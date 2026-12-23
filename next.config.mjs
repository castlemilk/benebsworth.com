import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import createMDX from '@next/mdx'

function computeDeterministicBuildId() {
  try {
    const tracked = execFileSync(
      'git',
      [
        'rev-parse',
        'HEAD:app',
        'HEAD:components',
        'HEAD:lib',
        'HEAD:next.config.mjs',
        'HEAD:postcss.config.mjs',
        'HEAD:package-lock.json',
        'HEAD:tsconfig.json',
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ).trim()
    const dirty = execFileSync(
      'git',
      [
        'diff',
        'HEAD',
        '--',
        'app',
        'components',
        'lib',
        'next.config.mjs',
        'postcss.config.mjs',
        'package-lock.json',
        'tsconfig.json',
      ],
      { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] },
    )
    if (tracked) {
      return createHash('sha256').update(tracked).update('\0').update(dirty).digest('hex').slice(0, 16)
    }
  } catch {
    // Fall back to Next.js default when built outside a git checkout.
  }
  return null
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  pageExtensions: ['ts', 'tsx', 'mdx'],
  images: { unoptimized: true },
  reactStrictMode: true,
  // Deterministic content-addressed build ID so unchanged HTML/RSC payloads keep
  // identical SHA-256 hashes across deploys and Cloudflare Pages skips re-uploading them.
  generateBuildId: async () => computeDeterministicBuildId(),
  // React Compiler: automatic memoization for client islands (quiz runner,
  // audio player, chart tooltips). Client-only transform — server components
  // are skipped by design in Next's integration.
  reactCompiler: true,
  typescript: {
    // Type checking already gates twice outside the build: the pre-commit
    // hook runs tsc on every commit and `task verify`/`task lint` run it
    // standalone. The build's own pass costs ~18s of wall time on every
    // build (including deploy builds) checking the same files with the same
    // tsconfig — pure duplication. Export-time failures (bad MDX, missing
    // demo exports) are unaffected: those surface during static generation
    // regardless of this flag.
    ignoreBuildErrors: true,
  },

  experimental: {
    optimizePackageImports: ['lucide-react'],
    cssChunking: { type: 'graph', requestCost: 30000, weightDistribution: 0.35 },
    // Persistent Turbopack compile cache across builds — the dominant build
    // cost is compilation, and most modules don't change between builds.
    turbopackFileSystemCacheForBuild: true,
    ...(process.env.NEXT_BUILD_CPUS
      ? {
          cpus: Number(process.env.NEXT_BUILD_CPUS),
          staticGenerationMaxConcurrency: Number(
            process.env.NEXT_STATIC_GEN_CONCURRENCY || Math.max(4, Number(process.env.NEXT_BUILD_CPUS) * 2),
          ),
        }
      : {}),
  },
}

const withMDX = createMDX({})
export default withMDX(nextConfig)
