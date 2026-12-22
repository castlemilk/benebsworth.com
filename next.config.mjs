import createMDX from '@next/mdx'

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  pageExtensions: ['ts', 'tsx', 'mdx'],
  images: { unoptimized: true },
  reactStrictMode: true,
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
          staticGenerationMaxConcurrency: 4,
        }
      : {}),
  },
}

const withMDX = createMDX({})
export default withMDX(nextConfig)
