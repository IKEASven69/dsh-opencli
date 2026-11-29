/**
 * SKILL.md 配方漂移门禁(0.2.1:配方门扩展)——SKILL.md 是随包分发的 agent 人机手册,
 * 里面的 site/opencli 配方如果与上游 cli-manifest.json 漂移(命令改名/参数改名/格式口径),
 * agent 会照着坏配方跑,失败还不知道为什么。本门禁把配方当测试断言:
 *  ① 每个 `site <站> <命令>` / `opencli <站> <命令>`(含 ctl --site "..." 引号内嵌配方)必须
 *     是 manifest 真实存在的 (site, command) 组合
 *  ② 配方内的 `--参数` 必须在该命令的 manifest 参数表里(参数名漂移即红)
 *  ③ `site_batch { command:"X", sites:[...] }` 逐站核验 X 命令存在
 * 站名/命令名形态白名单(小写字母数字连字符)之外的 token 视为占位符跳过,不误报。
 * manifest 缺席(未装 OpenCLI 的干净机)整文件跳过——与 knowledge-gate 同款环境纪律。
 * 真实案例(本门禁的出生证明):SKILL.md 微博追更配方曾写 `--start <上次时间> --end <现在>`,
 * 而上游 manifest 的 start/end 是 YYYY-MM-DD(Asia/Shanghai)——自由文本时间戳会被拒。
 */
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { locateManifest } from './knowledge-gate.ts'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const skillPath = join(repoRoot, 'SKILL.md')

interface ManifestEntry { site: string; name: string; args?: Array<{ name: string }> }

function loadManifestEntries(): ManifestEntry[] | null {
  const loc = locateManifest()
  if (loc === null || !existsSync(loc.path)) return null
  const raw = JSON.parse(readFileSync(loc.path, 'utf8')) as unknown
  if (!Array.isArray(raw)) return null
  return raw.filter((e): e is ManifestEntry =>
    e !== null && typeof e === 'object' &&
    typeof (e as { site?: unknown }).site === 'string' && typeof (e as { name?: unknown }).name === 'string')
}

const TOKEN_OK = /^[a-z0-9][a-z0-9-]*$/

/** 从 SKILL.md 抽全部配方调用:`site s c ...` / `opencli s c ...`(含 ctl --site "..." 引号内嵌)。 */
function extractRecipes(skill: string): string[] {
  const found: string[] = []
  const push = (m: string | undefined): void => { if (m !== undefined && m.length > 0) found.push(m) }
  // 反引号 span 内的裸配方
  for (const span of skill.matchAll(/`([^`\n]+)`/g)) {
    const t = span[1] ?? ''
    for (const m of t.matchAll(/(?:^|[\s;=("])(site|opencli)\s+([a-z0-9][a-z0-9-]*)\s+([a-z0-9][a-z0-9-]*)(\s+--\S+(?:\s+<?[^`]*?>?)?)?(?=[\s)`]|$)/gi)) {
      push(`${m[1]} ${m[2]} ${m[3]}${m[4] ?? ''}`.trim())
    }
    // ctl --site "site juejin hot" 引号内嵌配方
    for (const q of t.matchAll(/"((?:site|opencli)\s+[a-z0-9][a-z0-9-]*\s+[a-z0-9][a-z0-9-]*(?:\s+--\S+(?:\s+\S+)?)*)"/gi)) {
      push(q[1] ?? '')
    }
  }
  // site_batch JSON 形态:{ command:"X", sites:["a","b"], args:[...] }——站点只取 sites:[...] 段
  // (args 段的字符串值如 "following" 不是站名,全 body 抓引号会误报)
  for (const sb of skill.matchAll(/site_batch\s*\{([^}]*)\}/g)) {
    const body = sb[1] ?? ''
    const cmd = /command\s*:\s*"([a-z0-9][a-z0-9-]*)"/.exec(body)?.[1]
    const sitesSeg = /sites\s*:\s*\[([^\]]*)\]/.exec(body)?.[1] ?? ''
    const sites = [...sitesSeg.matchAll(/"([a-z0-9][a-z0-9-]*)"/g)].map((x) => x[1] ?? '').filter((x) => x !== cmd)
    if (cmd !== undefined && sites.length > 0) push(`site_batch ${cmd} ${sites.join(' ')}`)
  }
  return [...new Set(found)]
}

describe('SKILL.md 配方漂移门禁(0.2.1)', () => {
  const manifest = loadManifestEntries()
  const skill = existsSync(skillPath) ? readFileSync(skillPath, 'utf8') : ''
  // 找不到 manifest(未装 OpenCLI CLI 的机器)如实 skip,不假红也不假绿(knowledge-gate 同款)
  it.skipIf(manifest === null)('环境守卫:manifest 已装载且 SKILL.md 在仓库根', () => {
    expect(manifest!.length).toBeGreaterThan(500)
    expect(skill.length).toBeGreaterThan(1000)
  })

  it('全部 site/opencli 配方 → manifest 真实存在(site+command 组合)', () => {
    if (manifest === null) return
    const pairs = new Set(manifest.map((e) => `${e.site} ${e.name}`))
    const bad: string[] = []
    for (const r of extractRecipes(skill)) {
      const m = /^(site|opencli|site_batch)\s+(.+)$/.exec(r)
      if (m === null) continue
      if (m[1] === 'site_batch') {
        const [cmd = '', ...sites] = m[2]!.split(/\s+/)
        for (const s of sites) if (!pairs.has(`${s} ${cmd}`)) bad.push(`site_batch: ${s} ${cmd}(SKILL 配方引用的站×命令不在 manifest)`)
        continue
      }
      const [s = '', c = ''] = m[2]!.split(/\s+/)
      if (!TOKEN_OK.test(s) || !TOKEN_OK.test(c)) continue // 占位符(如 <站点命令>)不核验
      if (!pairs.has(`${s} ${c}`)) bad.push(`${m[1]} ${s} ${c}`)
    }
    expect(bad, `配方漂移(SKILL.md 引用了 manifest 不存在的命令):\n${bad.join('\n')}`).toEqual([])
  })

  it('配方内 --参数 → 该命令 manifest 参数表真实存在', () => {
    if (manifest === null) return
    const argIndex = new Map<string, Set<string>>()
    for (const e of manifest) argIndex.set(`${e.site} ${e.name}`, new Set((e.args ?? []).map((a) => a.name)))
    const bad: string[] = []
    for (const r of extractRecipes(skill)) {
      const m = /^(site|opencli)\s+([a-z0-9][a-z0-9-]*)\s+([a-z0-9][a-z0-9-]*)(.*)$/.exec(r)
      if (m === null) continue
      const allowed = argIndex.get(`${m[2]} ${m[3]}`)
      if (allowed === undefined) continue // 上一条用例已报命令级漂移
      for (const flag of (m[4] ?? '').matchAll(/--([A-Za-z0-9-]+)/g)) {
        const name = flag[1] ?? ''
        if (!allowed.has(name)) bad.push(`${m[1]} ${m[2]} ${m[3]} --${name}(manifest 参数表:${[...allowed].join(',') || '无'})`)
      }
    }
    expect(bad, `参数漂移(SKILL.md 配方引用了 manifest 不存在的参数):\n${bad.join('\n')}`).toEqual([])
  })
})
