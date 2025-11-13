/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    appDir: true,
  },
  images: {
    domains: ['nyc1.vultrobjects.com', 'ewr1.vultrobjects.com'], // Vultr Object Storage domains
  },
}

module.exports = nextConfig
