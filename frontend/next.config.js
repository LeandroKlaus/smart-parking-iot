const path = require('path')
const os = require('os')

// O projeto roda de um pendrive FAT32, que nao suporta os snapshots de
// timestamp que o webpack usa para persistir o cache de build. Sem isso
// o Next recompila tudo do zero a cada start (~50s) e loga
// "PackFileCacheStrategy: Unable to snapshot resolve dependencies".
// Mandamos so o cache para a pasta temporaria da maquina local; o codigo
// continua todo no pendrive. os.tmpdir() resolve para o disco local de
// qualquer PC onde o pendrive for plugado.
const cacheBase = path.join(os.tmpdir(), 'sp-allinone-webpack')

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  webpack: (config, { isServer }) => {
    if (config.cache && config.cache.type === 'filesystem') {
      config.cache.cacheDirectory = path.join(cacheBase, isServer ? 'server' : 'client')
    }
    return config
  },
}

module.exports = nextConfig
