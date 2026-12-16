// Written by tools/chains/pull.mjs from the chain file of Sourcify. Do not edit.
import type { CatalogChain } from './catalog.ts'

export const CATALOG_DATA: CatalogChain[] = [
 {
  "id": 1,
  "name": "Ethereum Mainnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://eth.blockscout.com",
  "pro": true,
  "drpc": "ethereum",
  "quicknode": ".quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 10,
  "name": "OP Mainnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://explorer.optimism.io",
  "pro": true,
  "drpc": "optimism",
  "quicknode": ".optimism.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 14,
  "name": "Flare Mainnet",
  "coin": {
   "name": "Flare",
   "symbol": "FLR",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://flare-explorer.flare.network",
  "pro": false,
  "drpc": "flare",
  "quicknode": ".flare-mainnet.quiknode.pro/<token>/ext/bc/C/rpc/",
  "open": null
 },
 {
  "id": 19,
  "name": "Songbird Canary Network",
  "coin": {
   "name": "Songbird",
   "symbol": "SGB",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://songbird-explorer.flare.network",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://songbird-api.flare.network/ext/C/rpc"
 },
 {
  "id": 25,
  "name": "Cronos Mainnet",
  "coin": {
   "name": "Cronos",
   "symbol": "CRO",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "cronos",
  "quicknode": null,
  "open": null
 },
 {
  "id": 30,
  "name": "Rootstock",
  "coin": {
   "name": "Smart Bitcoin",
   "symbol": "RBTC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://rootstock.blockscout.com",
  "pro": true,
  "drpc": "rootstock",
  "quicknode": null,
  "open": null
 },
 {
  "id": 31,
  "name": "Rootstock Testnet",
  "coin": {
   "name": "Testnet Smart Bitcoin",
   "symbol": "tRBTC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://rootstock-testnet.blockscout.com",
  "pro": true,
  "drpc": "rootstock-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 40,
  "name": "Telos Mainnet",
  "coin": {
   "name": "Telos",
   "symbol": "TLOS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://teloscan.io",
  "pro": false,
  "drpc": "telos",
  "quicknode": null,
  "open": null
 },
 {
  "id": 50,
  "name": "XDC Mainnet",
  "coin": {
   "name": "XinFin",
   "symbol": "XDC",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "xdc",
  "quicknode": null,
  "open": null
 },
 {
  "id": 51,
  "name": "XDC Apothem Testnet",
  "coin": {
   "name": "XinFin",
   "symbol": "TXDC",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "xdc-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 56,
  "name": "BNB Smart Chain Mainnet",
  "coin": {
   "name": "BNB Chain Native Token",
   "symbol": "BNB",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "bsc",
  "quicknode": ".bsc.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 57,
  "name": "Syscoin Mainnet",
  "coin": {
   "name": "Syscoin",
   "symbol": "SYS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.syscoin.org"
 },
 {
  "id": 61,
  "name": "Ethereum Classic",
  "coin": {
   "name": "Ether",
   "symbol": "ETC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://etc.blockscout.com",
  "pro": true,
  "drpc": "ethereum-classic",
  "quicknode": null,
  "open": null
 },
 {
  "id": 63,
  "name": "Ethereum Classic Mordor",
  "coin": {
   "name": "Mordor Ether",
   "symbol": "METC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://etc-mordor.blockscout.com",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.mordor.etccooperative.org"
 },
 {
  "id": 66,
  "name": "OKXChain Mainnet",
  "coin": {
   "name": "OKXChain Global Utility Token",
   "symbol": "OKT",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "oktc",
  "quicknode": null,
  "open": null
 },
 {
  "id": 81,
  "name": "Astar Shibuya",
  "coin": null,
  "etherscan": false,
  "blockscout": "https://shibuya.blockscout.com",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc-1.japanopenchain.org:8545"
 },
 {
  "id": 83,
  "name": "Meter Testnet",
  "coin": {
   "name": "Meter",
   "symbol": "MTR",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpctest.meter.io"
 },
 {
  "id": 88,
  "name": "Viction",
  "coin": {
   "name": "Viction",
   "symbol": "VIC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "viction",
  "quicknode": null,
  "open": null
 },
 {
  "id": 89,
  "name": "Viction Testnet",
  "coin": {
   "name": "Viction",
   "symbol": "VIC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "viction-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 96,
  "name": "Bitkub Chain",
  "coin": {
   "name": "KUB Coin",
   "symbol": "KUB",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.bitkubchain.io"
 },
 {
  "id": 97,
  "name": "BNB Smart Chain Testnet",
  "coin": {
   "name": "BNB Chain Native Token",
   "symbol": "tBNB",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "bsc-testnet",
  "quicknode": ".bsc-testnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 100,
  "name": "Gnosis",
  "coin": {
   "name": "xDAI",
   "symbol": "XDAI",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://gnosisscan.io",
  "pro": true,
  "drpc": "gnosis",
  "quicknode": ".xdai.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 106,
  "name": "Velas Mainnet",
  "coin": {
   "name": "Velas",
   "symbol": "VLX",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://evmexplorer.velas.com/rpc"
 },
 {
  "id": 109,
  "name": "Shibarium",
  "coin": {
   "name": "BONE Shibarium",
   "symbol": "BONE",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "shibarium",
  "quicknode": null,
  "open": null
 },
 {
  "id": 114,
  "name": "Flare Testnet Coston2",
  "coin": {
   "name": "Coston2 Flare",
   "symbol": "C2FLR",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "flare-testnet",
  "quicknode": ".flare-coston2.quiknode.pro/<token>/ext/bc/C/rpc/",
  "open": null
 },
 {
  "id": 122,
  "name": "Fuse",
  "coin": {
   "name": "Fuse",
   "symbol": "FUSE",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.fuse.io",
  "pro": true,
  "drpc": "fuse",
  "quicknode": null,
  "open": null
 },
 {
  "id": 123,
  "name": "Fuse Sparknet",
  "coin": {
   "name": "Spark",
   "symbol": "SPARK",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.fusespark.io",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.fusespark.io"
 },
 {
  "id": 130,
  "name": "Unichain Mainnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://unichain.blockscout.com",
  "pro": true,
  "drpc": "unichain",
  "quicknode": ".unichain-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 133,
  "name": "HSKChain Testnet",
  "coin": {
   "name": "HashKey EcoPoints",
   "symbol": "HSK",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "hashkey-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 137,
  "name": "Polygon Mainnet",
  "coin": {
   "name": "POL",
   "symbol": "POL",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://polygon.blockscout.com",
  "pro": true,
  "drpc": "polygon",
  "quicknode": ".matic.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 143,
  "name": "Monad Mainnet",
  "coin": {
   "name": "Monad",
   "symbol": "MON",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "monad-mainnet",
  "quicknode": ".monad-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 146,
  "name": "Sonic Mainnet",
  "coin": {
   "name": "Sonic",
   "symbol": "S",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "sonic",
  "quicknode": ".sonic-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 169,
  "name": "Manta Pacific Mainnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "manta-pacific",
  "quicknode": null,
  "open": null
 },
 {
  "id": 177,
  "name": "HashKey",
  "coin": {
   "name": "HashKey EcoPoints",
   "symbol": "HSK",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://hsk.blockscout.com",
  "pro": true,
  "drpc": "hashkey",
  "quicknode": null,
  "open": null
 },
 {
  "id": 196,
  "name": "X Layer Mainnet",
  "coin": {
   "name": "X Layer Global Utility Token",
   "symbol": "OKB",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "xlayer",
  "quicknode": ".xlayer-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 199,
  "name": "BitTorrent Chain Mainnet",
  "coin": {
   "name": "BitTorrent",
   "symbol": "BTT",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.bt.io"
 },
 {
  "id": 204,
  "name": "opBNB Mainnet",
  "coin": {
   "name": "BNB Chain Native Token",
   "symbol": "BNB",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "opbnb",
  "quicknode": null,
  "open": null
 },
 {
  "id": 223,
  "name": "B2 Mainnet",
  "coin": {
   "name": "Bitcoin",
   "symbol": "BTC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://mainnet-backend.bsquared.network",
  "pro": false,
  "drpc": "bsquared",
  "quicknode": null,
  "open": null
 },
 {
  "id": 232,
  "name": "Lens",
  "coin": {
   "name": "GHO",
   "symbol": "GHO",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "lens",
  "quicknode": null,
  "open": null
 },
 {
  "id": 239,
  "name": "TAC Mainnet",
  "coin": {
   "name": "TAC",
   "symbol": "TAC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.tac.build",
  "pro": true,
  "drpc": "tac",
  "quicknode": null,
  "open": null
 },
 {
  "id": 240,
  "name": "Cronos zkEVM Testnet",
  "coin": {
   "name": "Cronos zkEVM Test Coin",
   "symbol": "zkTCRO",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "cronos-zkevm-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 250,
  "name": "Fantom Opera",
  "coin": {
   "name": "Fantom",
   "symbol": "FTM",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "fantom",
  "quicknode": null,
  "open": null
 },
 {
  "id": 252,
  "name": "Fraxtal Mainnet",
  "coin": {
   "name": "Frax",
   "symbol": "FRAX",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "fraxtal",
  "quicknode": null,
  "open": null
 },
 {
  "id": 288,
  "name": "Boba Network",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "boba-eth",
  "quicknode": null,
  "open": null
 },
 {
  "id": 291,
  "name": "Orderly",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.orderly.network",
  "pro": true,
  "drpc": "orderly",
  "quicknode": null,
  "open": null
 },
 {
  "id": 295,
  "name": "Hedera Mainnet",
  "coin": {
   "name": "hbar",
   "symbol": "HBAR",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": ".hedera-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 296,
  "name": "Hedera Testnet",
  "coin": {
   "name": "hbar",
   "symbol": "HBAR",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": ".hedera-testnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 300,
  "name": "ZKsync Era Sepolia Testnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://zksync-sepolia.blockscout.com",
  "pro": true,
  "drpc": "zksync-sepolia",
  "quicknode": ".zksync-sepolia.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 314,
  "name": "Filecoin Virtual Machine",
  "coin": {
   "name": "filecoin",
   "symbol": "FIL",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://filecoin.blockscout.com",
  "pro": true,
  "drpc": "filecoin",
  "quicknode": null,
  "open": null
 },
 {
  "id": 324,
  "name": "ZKsync Era",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://zksync.blockscout.com",
  "pro": true,
  "drpc": "zksync",
  "quicknode": ".zksync-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 338,
  "name": "Cronos Testnet",
  "coin": {
   "name": "Cronos Test Coin",
   "symbol": "TCRO",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://cronos-testnet.blockscout.com",
  "pro": true,
  "drpc": "cronos-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 360,
  "name": "Shape",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://shapescan.xyz",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://mainnet.shape.network"
 },
 {
  "id": 369,
  "name": "PulseChain Mainnet",
  "coin": {
   "name": "Pulse",
   "symbol": "PLS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://api.scan.pulsechain.com",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://pulsechain-rpc.publicnode.com"
 },
 {
  "id": 388,
  "name": "Cronos zkEVM Mainnet",
  "coin": {
   "name": "Cronos zkEVM CRO",
   "symbol": "zkCRO",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "cronos-zkevm",
  "quicknode": null,
  "open": null
 },
 {
  "id": 401,
  "name": "Ozone Chain Testnet",
  "coin": {
   "name": "OZONE",
   "symbol": "OZO",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://testnet.ozonescan.io",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://node2.testnet.ozonechain.io"
 },
 {
  "id": 480,
  "name": "World Mainnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://worldchain-mainnet.explorer.alchemy.com",
  "pro": true,
  "drpc": "worldchain",
  "quicknode": ".worldchain-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 488,
  "name": "BXN",
  "coin": {
   "name": "BlackFort Token",
   "symbol": "BXN",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://blackfortscan.com",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.blackfort.network/mainnet/rpc"
 },
 {
  "id": 545,
  "name": "Flow Testnet",
  "coin": {
   "name": "FLOW",
   "symbol": "FLOW",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://testnet.evm.flow.com",
  "pro": true,
  "drpc": null,
  "quicknode": ".flow-testnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 592,
  "name": "Astar",
  "coin": {
   "name": "Astar",
   "symbol": "ASTR",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://astar.blockscout.com",
  "pro": true,
  "drpc": "astar",
  "quicknode": null,
  "open": null
 },
 {
  "id": 714,
  "name": "Eden",
  "coin": {
   "name": "TIA",
   "symbol": "TIA",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://eden.blockscout.com",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.eden.gateway.fm"
 },
 {
  "id": 731,
  "name": "Telcoin Network Mainnet",
  "coin": {
   "name": "Telcoin",
   "symbol": "TEL",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://vxyyv5.telcoin.network"
 },
 {
  "id": 747,
  "name": "Flow Mainnet",
  "coin": {
   "name": "FLOW",
   "symbol": "FLOW",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://evm.flow.com",
  "pro": true,
  "drpc": null,
  "quicknode": ".flow-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 869,
  "name": "World Mobile",
  "coin": {
   "name": "World Mobile Token",
   "symbol": "WMTX",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.worldmobile.io",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://worldmobilechain-mainnet.g.alchemy.com/public"
 },
 {
  "id": 888,
  "name": "Wanchain Mainnet",
  "coin": {
   "name": "Wancoin",
   "symbol": "WAN",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://gwan-ssl.wandevs.org:56891/"
 },
 {
  "id": 904,
  "name": "Ault Blockchain Mainnet",
  "coin": {
   "name": "AULT Token",
   "symbol": "AULT",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": ".ault-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 919,
  "name": "Mode Testnet",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "mode-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 964,
  "name": "Subtensor EVM",
  "coin": {
   "name": "TAO",
   "symbol": "TAO",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "bittensor",
  "quicknode": null,
  "open": null
 },
 {
  "id": 988,
  "name": "Stable Mainnet",
  "coin": {
   "name": "USDT0",
   "symbol": "USDT0",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "stable",
  "quicknode": null,
  "open": null
 },
 {
  "id": 998,
  "name": "Hyperliquid EVM Testnet",
  "coin": {
   "name": "HYPE",
   "symbol": "HYPE",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "hyperliquid-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 999,
  "name": "HyperEVM Mainnet",
  "coin": {
   "name": "HYPE",
   "symbol": "HYPE",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "hyperliquid",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1001,
  "name": "Kaia Kairos Testnet",
  "coin": {
   "name": "KAIA",
   "symbol": "KAIA",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": ".kaia-kairos.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 1029,
  "name": "BitTorrent Chain Testnet",
  "coin": {
   "name": "BitTorrent",
   "symbol": "BTT",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://pre-rpc.bt.io"
 },
 {
  "id": 1030,
  "name": "Conflux eSpace",
  "coin": {
   "name": "CFX",
   "symbol": "CFX",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://evm.confluxrpc.com"
 },
 {
  "id": 1088,
  "name": "Metis Andromeda Mainnet",
  "coin": {
   "name": "Metis",
   "symbol": "METIS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "metis",
  "quicknode": null,
  "open": "https://andromeda.metis.io/?owner=1088"
 },
 {
  "id": 1101,
  "name": "Polygon zkEVM",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "polygon-zkevm",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1111,
  "name": "WEMIX3.0 Mainnet",
  "coin": {
   "name": "WEMIX",
   "symbol": "WEMIX",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "wemix",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1112,
  "name": "WEMIX3.0 Testnet",
  "coin": {
   "name": "TestnetWEMIX",
   "symbol": "tWEMIX",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "wemix-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1114,
  "name": "Core Blockchain Testnet2",
  "coin": {
   "name": "Core Blockchain Testnet2 Native Token",
   "symbol": "tCORE2",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "core-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1116,
  "name": "Core Blockchain Mainnet",
  "coin": {
   "name": "Core Blockchain Native Token",
   "symbol": "CORE",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "core",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1135,
  "name": "Lisk ",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://blockscout.lisk.com",
  "pro": true,
  "drpc": "lisk",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1285,
  "name": "Moonriver",
  "coin": {
   "name": "Moonriver",
   "symbol": "MOVR",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "moonriver",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1287,
  "name": "Moonbase Alpha",
  "coin": {
   "name": "Dev",
   "symbol": "DEV",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "moonbase-alpha",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1301,
  "name": "Unichain Sepolia Testnet",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://unichain-sepolia.blockscout.com",
  "pro": true,
  "drpc": "unichain-sepolia",
  "quicknode": ".unichain-sepolia.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 1315,
  "name": "DATA Network Aeneid",
  "coin": {
   "name": "DATA",
   "symbol": "DATA",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://aeneid.datanetscan.io",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://aeneid.datarpc.io"
 },
 {
  "id": 1328,
  "name": "Sei Testnet",
  "coin": {
   "name": "Sei",
   "symbol": "SEI",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": ".sei-atlantic.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 1329,
  "name": "Sei Mainnet",
  "coin": {
   "name": "Sei",
   "symbol": "SEI",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "sei",
  "quicknode": ".sei-pacific.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 1439,
  "name": "Injective Testnet",
  "coin": {
   "name": "Injective",
   "symbol": "INJ",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": ".injective-testnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 1480,
  "name": "Vana",
  "coin": {
   "name": "Vana",
   "symbol": "VANA",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": ".vana-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 1514,
  "name": "DATA Network",
  "coin": {
   "name": "DATA",
   "symbol": "DATA",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://www.datanetscan.io",
  "pro": true,
  "drpc": "story",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1597,
  "name": "Reactive Network Mainnet",
  "coin": {
   "name": "React",
   "symbol": "REACT",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://mainnet-rpc.rnk.dev"
 },
 {
  "id": 1625,
  "name": "Gravity Alpha Mainnet",
  "coin": {
   "name": "Gravity",
   "symbol": "G",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": ".gravity-alpham.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 1643,
  "name": "XGR Mainnet",
  "coin": {
   "name": "XGR",
   "symbol": "XGR",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.xgr.network"
 },
 {
  "id": 1672,
  "name": "Pharos Mainnet",
  "coin": {
   "name": "PharosCoin",
   "symbol": "PROS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "pharos",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1729,
  "name": "Reya",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.reya.network",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.reya.network"
 },
 {
  "id": 1740,
  "name": "Metal L2 Testnet",
  "coin": {
   "name": "ETH",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "metall2-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1750,
  "name": "Metal L2",
  "coin": {
   "name": "ETH",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "metall2",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1776,
  "name": "Injective",
  "coin": {
   "name": "Injective",
   "symbol": "INJ",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": ".injective-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 1829,
  "name": "Playnance Playblock",
  "coin": {
   "name": "PlayBlock",
   "symbol": "PBG",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.playblock.io",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.playblock.io"
 },
 {
  "id": 1868,
  "name": "Soneium",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://soneium.blockscout.com",
  "pro": true,
  "drpc": "soneium",
  "quicknode": ".soneium-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 1874,
  "name": "Whitechain Sepolia Testnet",
  "coin": {
   "name": "WBT",
   "symbol": "WBT",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.testnet.whitechain.io",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.testnet.whitechain.io"
 },
 {
  "id": 1875,
  "name": "Whitechain",
  "coin": {
   "name": "WhiteBIT Coin",
   "symbol": "WBT",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.whitechain.io",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.whitechain.io"
 },
 {
  "id": 1890,
  "name": "LightLink Phoenix Mainnet",
  "coin": {
   "name": "Ethereum",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://phoenix.lightlink.io",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://replicator.phoenix.lightlink.io/rpc/v1"
 },
 {
  "id": 1891,
  "name": "LightLink Pegasus Testnet",
  "coin": {
   "name": "Ethereum",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://pegasus.lightlink.io",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://replicator.pegasus.lightlink.io/rpc/v1"
 },
 {
  "id": 1923,
  "name": "Swellchain",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "swell",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1924,
  "name": "Swellchain Testnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "swell-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1946,
  "name": "Soneium Minato Testnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://soneium-minato.blockscout.com",
  "pro": true,
  "drpc": "soneium-minato",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1952,
  "name": "X Layer Testnet",
  "coin": {
   "name": "X Layer Global Utility Token in testnet",
   "symbol": "OKB",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "xlayer-testnet",
  "quicknode": ".xlayer-testnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 2017,
  "name": "Telcoin Network Testnet",
  "coin": {
   "name": "Telcoin",
   "symbol": "TEL",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.adiri.tel"
 },
 {
  "id": 2020,
  "name": "Ronin Mainnet",
  "coin": {
   "name": "RON",
   "symbol": "RON",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.roninchain.com",
  "pro": true,
  "drpc": "ronin",
  "quicknode": null,
  "open": null
 },
 {
  "id": 2201,
  "name": "Stable Testnet",
  "coin": {
   "name": "USDT0",
   "symbol": "USDT0",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.testnet.stable.xyz"
 },
 {
  "id": 2221,
  "name": "Kava Testnet",
  "coin": {
   "name": "TKava",
   "symbol": "TKAVA",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "kava-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 2222,
  "name": "Kava",
  "coin": {
   "name": "Kava",
   "symbol": "KAVA",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "kava",
  "quicknode": null,
  "open": null
 },
 {
  "id": 2288,
  "name": "Moca Chain",
  "coin": {
   "name": "MOCA",
   "symbol": "MOCA",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://scan.mocachain.org",
  "pro": true,
  "drpc": "moca",
  "quicknode": null,
  "open": null
 },
 {
  "id": 2345,
  "name": "GOAT Network",
  "coin": {
   "name": "Bitcoin",
   "symbol": "BTC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "goat-mainnet-alpha",
  "quicknode": null,
  "open": null
 },
 {
  "id": 2366,
  "name": "KiteAI Mainnet",
  "coin": {
   "name": "Kite",
   "symbol": "KITE",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://kitescan.ai",
  "pro": true,
  "drpc": "kite",
  "quicknode": null,
  "open": null
 },
 {
  "id": 2368,
  "name": "KiteAI Testnet",
  "coin": {
   "name": "Kite",
   "symbol": "KITE",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://testnet.kitescan.ai",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc-testnet.gokite.ai"
 },
 {
  "id": 2391,
  "name": "TAC SPB",
  "coin": {
   "name": "TAC",
   "symbol": "TAC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://spb.explorer.tac.build",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc-public-spb.tac.build"
 },
 {
  "id": 2442,
  "name": "Polygon zkEVM Cardona Testnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "polygon-zkevm-cardona",
  "quicknode": null,
  "open": null
 },
 {
  "id": 2523,
  "name": "Fraxtal Hoodi Testnet",
  "coin": {
   "name": "Frax",
   "symbol": "FRAX",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "fraxtal-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 2700,
  "name": "Orbinum Testnet",
  "coin": {
   "name": "ORB",
   "symbol": "ORB",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.testnet.orbinum.network",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.testnet.orbinum.io"
 },
 {
  "id": 2741,
  "name": "Abstract Mainnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "abstract",
  "quicknode": null,
  "open": null
 },
 {
  "id": 2818,
  "name": "Morph",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "morph",
  "quicknode": ".morph-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 2910,
  "name": "Morph Hoodi",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "morph-hoodi",
  "quicknode": ".morph-hoodi.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 3111,
  "name": "Alpha Chain Mainnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://scan.goalpha.org",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.goalpha.org"
 },
 {
  "id": 3338,
  "name": "peaq",
  "coin": {
   "name": "peaq",
   "symbol": "PEAQ",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "peaq",
  "quicknode": ".peaq-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 3343,
  "name": "Edge",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "edge",
  "quicknode": null,
  "open": null
 },
 {
  "id": 3637,
  "name": "Botanix Mainnet",
  "coin": {
   "name": "Botanix",
   "symbol": "BTC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "botanix",
  "quicknode": null,
  "open": null
 },
 {
  "id": 4000,
  "name": "Ozone Chain Mainnet",
  "coin": {
   "name": "OZONE",
   "symbol": "OZO",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://node1.ozonechain.io"
 },
 {
  "id": 4114,
  "name": "Citrea Mainnet",
  "coin": {
   "name": "Citrea BTC",
   "symbol": "cBTC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.mainnet.citrea.xyz",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.mainnet.citrea.xyz"
 },
 {
  "id": 4153,
  "name": "RISE",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.risechain.com",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.risechain.com/"
 },
 {
  "id": 4200,
  "name": "Merlin Mainnet",
  "coin": {
   "name": "BTC",
   "symbol": "BTC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "merlin",
  "quicknode": null,
  "open": null
 },
 {
  "id": 4202,
  "name": "Lisk Sepolia Testnet",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "lisk-sepolia",
  "quicknode": null,
  "open": null
 },
 {
  "id": 4217,
  "name": "Tempo Mainnet",
  "coin": {
   "name": "No native currency",
   "symbol": "USD",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "tempo-mainnet",
  "quicknode": ".tempo-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 4326,
  "name": "MegaETH Mainnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://megaeth.blockscout.com",
  "pro": true,
  "drpc": "megaeth",
  "quicknode": ".megaeth-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 4352,
  "name": "Memecore Mainnet",
  "coin": {
   "name": "M",
   "symbol": "M",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.memecore.net"
 },
 {
  "id": 4460,
  "name": "Orderly Testnet",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://testnet-explorer.orderly.org",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://testnet-rpc.orderly.org"
 },
 {
  "id": 4663,
  "name": "Robinhood Chain",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://robinhoodchain.blockscout.com",
  "pro": true,
  "drpc": "robinhood",
  "quicknode": ".robinhood-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 4689,
  "name": "IoTeX Network Mainnet",
  "coin": {
   "name": "IoTeX",
   "symbol": "IOTX",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://babel-api.mainnet.iotex.io"
 },
 {
  "id": 4690,
  "name": "IoTeX Network Testnet",
  "coin": {
   "name": "IoTeX",
   "symbol": "IOTX",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://babel-api.testnet.iotex.io"
 },
 {
  "id": 4801,
  "name": "World Sepolia Testnet",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://worldchain-sepolia.explorer.alchemy.com",
  "pro": true,
  "drpc": "worldchain-sepolia",
  "quicknode": ".worldchain-sepolia.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 4888,
  "name": "BXN Testnet",
  "coin": {
   "name": "BlackFort Testnet Token",
   "symbol": "BXNT",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://testnet.blackfortscan.com",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.blackfort.network/testnet/rpc"
 },
 {
  "id": 5000,
  "name": "Mantle Mainnet",
  "coin": {
   "name": "Mantle",
   "symbol": "MNT",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "mantle",
  "quicknode": ".mantle-mainnet.quiknode.pro/<token>/",
  "open": "https://rpc.mantle.xyz"
 },
 {
  "id": 5003,
  "name": "Mantle Sepolia Testnet",
  "coin": {
   "name": "Sepolia Mantle",
   "symbol": "MNT",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "mantle-sepolia",
  "quicknode": ".mantle-sepolia.quiknode.pro/<token>/",
  "open": "https://rpc.sepolia.mantle.xyz"
 },
 {
  "id": 5042,
  "name": "Arc Mainnet",
  "coin": {
   "name": "USDC",
   "symbol": "USDC",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://explorer.arc.io",
  "pro": true,
  "drpc": "arc",
  "quicknode": ".arc-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 5115,
  "name": "Citrea Testnet",
  "coin": {
   "name": "Citrea BTC",
   "symbol": "cBTC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.testnet.citrea.xyz",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.testnet.citrea.xyz"
 },
 {
  "id": 5330,
  "name": "Superseed",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "superseed",
  "quicknode": null,
  "open": null
 },
 {
  "id": 5611,
  "name": "opBNB Testnet",
  "coin": {
   "name": "BNB Chain Native Token",
   "symbol": "tBNB",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "opbnb-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 5700,
  "name": "Syscoin Testnet Tanenbaum",
  "coin": {
   "name": "Testnet Syscoin",
   "symbol": "tSYS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.tanenbaum.io"
 },
 {
  "id": 6122,
  "name": "Tea Mainnet",
  "coin": {
   "name": "Tea",
   "symbol": "TEA",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "tea",
  "quicknode": null,
  "open": null
 },
 {
  "id": 6292,
  "name": "MAYA CHAIN",
  "coin": {
   "name": "Maya 3G",
   "symbol": "M3G",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://scan.mayachain.io",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.mayachain.io"
 },
 {
  "id": 6343,
  "name": "MegaETH Testnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://carrot.megaeth.com/rpc"
 },
 {
  "id": 6497,
  "name": "Awaji",
  "coin": {
   "name": "MIZU",
   "symbol": "MIZU",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://awaji.blockscout.com",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.awaji.mizuhiki.io"
 },
 {
  "id": 6498,
  "name": "Mizuhiki",
  "coin": {
   "name": "MIZU",
   "symbol": "MIZU",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://mizuhiki.blockscout.com",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.mizuhiki.io"
 },
 {
  "id": 7000,
  "name": "ZetaChain",
  "coin": {
   "name": "Zeta",
   "symbol": "ZETA",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://zetascan.com",
  "pro": true,
  "drpc": "zeta-chain",
  "quicknode": null,
  "open": null
 },
 {
  "id": 7001,
  "name": "ZetaChain: Athens Testnet",
  "coin": {
   "name": "Zeta",
   "symbol": "ZETA",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://testnet.zetascan.com",
  "pro": false,
  "drpc": "zeta-chain-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 7560,
  "name": "Cyber Mainnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": ".cyber-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 8217,
  "name": "Kaia Mainnet",
  "coin": {
   "name": "KAIA",
   "symbol": "KAIA",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "klaytn",
  "quicknode": ".kaia-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 8453,
  "name": "Base Mainnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://base.blockscout.com",
  "pro": true,
  "drpc": "base",
  "quicknode": ".base-mainnet.quiknode.pro/<token>/",
  "open": "https://mainnet.base.org/"
 },
 {
  "id": 9745,
  "name": "Plasma Mainnet",
  "coin": {
   "name": "Plasma",
   "symbol": "XPL",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "plasma",
  "quicknode": ".plasma-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 9746,
  "name": "Plasma Testnet",
  "coin": {
   "name": "Testnet Plasma",
   "symbol": "XPL",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "plasma-testnet",
  "quicknode": ".plasma-testnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 10143,
  "name": "Monad Testnet",
  "coin": {
   "name": "Testnet MON Token",
   "symbol": "MON",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "monad-testnet",
  "quicknode": ".monad-testnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 10200,
  "name": "Gnosis Chiado Testnet",
  "coin": {
   "name": "Chiado xDAI",
   "symbol": "XDAI",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://gnosis-chiado.blockscout.com",
  "pro": true,
  "drpc": "gnosis-chiado",
  "quicknode": null,
  "open": null
 },
 {
  "id": 10904,
  "name": "Ault Blockchain Testnet",
  "coin": {
   "name": "Testnet AULT Token",
   "symbol": "AULT",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": ".ault-testnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 11011,
  "name": "Shape Testnet",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://sepolia.shapescan.xyz",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://sepolia.shape.network"
 },
 {
  "id": 11124,
  "name": "Abstract Sepolia Testnet",
  "coin": {
   "name": "ETH",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "abstract-sepolia",
  "quicknode": null,
  "open": null
 },
 {
  "id": 11235,
  "name": "Haqq Network",
  "coin": {
   "name": "Islamic Coin",
   "symbol": "ISLM",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "haqq",
  "quicknode": null,
  "open": null
 },
 {
  "id": 13371,
  "name": "Immutable zkEVM",
  "coin": {
   "name": "IMX",
   "symbol": "IMX",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.immutable.com",
  "pro": true,
  "drpc": "immutable-zkevm",
  "quicknode": null,
  "open": null
 },
 {
  "id": 13473,
  "name": "Immutable zkEVM Testnet",
  "coin": {
   "name": "Test IMX",
   "symbol": "tIMX",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.testnet.immutable.com",
  "pro": true,
  "drpc": "immutable-zkevm-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 14601,
  "name": "Sonic Testnet",
  "coin": {
   "name": "Sonic",
   "symbol": "S",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "sonic-testnet-v2",
  "quicknode": null,
  "open": null
 },
 {
  "id": 14800,
  "name": "Vana Moksha Testnet",
  "coin": {
   "name": "VANA",
   "symbol": "VANA",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": ".vana-moksha.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 16602,
  "name": "0G Galileo Testnet",
  "coin": {
   "name": "0G",
   "symbol": "0G",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "0g-galileo-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 16661,
  "name": "0G Mainnet",
  "coin": {
   "name": "0G",
   "symbol": "0G",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "0g-mainnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 17000,
  "name": "Holesky",
  "coin": {
   "name": "Testnet ETH",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "holesky",
  "quicknode": null,
  "open": null
 },
 {
  "id": 19480,
  "name": "QMS Testnet",
  "coin": {
   "name": "QMS",
   "symbol": "QMS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "qms-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 20310,
  "name": "Alpen Testnet III",
  "coin": {
   "name": "Signet BTC",
   "symbol": "sBTC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "alpen-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 23294,
  "name": "Oasis Sapphire Mainnet",
  "coin": {
   "name": "Sapphire Rose",
   "symbol": "ROSE",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://sapphire.oasis.io"
 },
 {
  "id": 23295,
  "name": "Oasis Sapphire Testnet",
  "coin": {
   "name": "Sapphire Test Rose",
   "symbol": "TEST",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://testnet.sapphire.oasis.io"
 },
 {
  "id": 25925,
  "name": "Bitkub Chain Testnet",
  "coin": {
   "name": "KUB Coin",
   "symbol": "tKUB",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://testnet.kubscan.com",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc-testnet.bitkubchain.io"
 },
 {
  "id": 29032,
  "name": "Alpen",
  "coin": {
   "name": "Bitcoin",
   "symbol": "BTC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "alpen",
  "quicknode": null,
  "open": null
 },
 {
  "id": 31611,
  "name": "Mezo Testnet",
  "coin": {
   "name": "Bitcoin",
   "symbol": "BTC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "mezo-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 31612,
  "name": "Mezo",
  "coin": {
   "name": "Bitcoin",
   "symbol": "BTC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "mezo",
  "quicknode": null,
  "open": null
 },
 {
  "id": 32026,
  "name": "Numen Mainnet",
  "coin": {
   "name": "Numen",
   "symbol": "NUMN",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.numen-network.org"
 },
 {
  "id": 32769,
  "name": "Zilliqa 2 Mainnet",
  "coin": {
   "name": "Zilliqa",
   "symbol": "ZIL",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://zilliqa.blockscout.com",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://api.zilliqa.com"
 },
 {
  "id": 33111,
  "name": "APE Curtis",
  "coin": {
   "name": "ApeCoin",
   "symbol": "APE",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://apechain-curtis.blockscout.com",
  "pro": true,
  "drpc": "apechain-curtis",
  "quicknode": null,
  "open": null
 },
 {
  "id": 33139,
  "name": "ApeChain",
  "coin": {
   "name": "ApeCoin",
   "symbol": "APE",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://apechain.blockscout.com",
  "pro": true,
  "drpc": "apechain",
  "quicknode": null,
  "open": null
 },
 {
  "id": 33431,
  "name": "Edge Testnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "edge-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 34443,
  "name": "Mode",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "mode",
  "quicknode": null,
  "open": null
 },
 {
  "id": 36888,
  "name": "AB Core Mainnet",
  "coin": {
   "name": "AB",
   "symbol": "AB",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "abcore",
  "quicknode": null,
  "open": null
 },
 {
  "id": 36900,
  "name": "ADI Chain",
  "coin": {
   "name": "ADI",
   "symbol": "ADI",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "adi",
  "quicknode": null,
  "open": null
 },
 {
  "id": 37111,
  "name": "Lens Testnet",
  "coin": {
   "name": "GRASS",
   "symbol": "GRASS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "lens-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 42161,
  "name": "Arbitrum One Mainnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://arbitrum.blockscout.com",
  "pro": true,
  "drpc": "arbitrum",
  "quicknode": ".arbitrum-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 42170,
  "name": "Arbitrum Nova",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://arbitrum-nova.blockscout.com",
  "pro": true,
  "drpc": "arbitrum-nova",
  "quicknode": ".nova-mainnet.quiknode.pro/<token>/",
  "open": "https://nova.arbitrum.io/rpc"
 },
 {
  "id": 42220,
  "name": "Celo Mainnet",
  "coin": {
   "name": "CELO",
   "symbol": "CELO",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://celo.blockscout.com",
  "pro": true,
  "drpc": "celo",
  "quicknode": ".celo-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 42261,
  "name": "Oasis Emerald Testnet",
  "coin": {
   "name": "Emerald Test Rose",
   "symbol": "TEST",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://testnet.emerald.oasis.io/"
 },
 {
  "id": 42262,
  "name": "Oasis Emerald Mainnet",
  "coin": {
   "name": "Emerald Rose",
   "symbol": "ROSE",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://emerald.oasis.io"
 },
 {
  "id": 42431,
  "name": "Tempo Testnet Moderato",
  "coin": {
   "name": "No native currency",
   "symbol": "USD",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "tempo-moderato-testnet",
  "quicknode": ".tempo-testnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 42793,
  "name": "Etherlink",
  "coin": {
   "name": "tez",
   "symbol": "XTZ",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.etherlink.com",
  "pro": true,
  "drpc": "etherlink",
  "quicknode": null,
  "open": null
 },
 {
  "id": 43111,
  "name": "Hemi",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "hemi",
  "quicknode": ".hemi-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 43113,
  "name": "Avalanche Fuji Testnet",
  "coin": {
   "name": "Avalanche",
   "symbol": "AVAX",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "avalanche-fuji",
  "quicknode": ".avalanche-testnet.quiknode.pro/<token>/ext/bc/C/rpc/",
  "open": null
 },
 {
  "id": 43114,
  "name": "Avalanche C-Chain",
  "coin": {
   "name": "Avalanche",
   "symbol": "AVAX",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "avalanche",
  "quicknode": ".avalanche-mainnet.quiknode.pro/<token>/ext/bc/C/rpc/",
  "open": null
 },
 {
  "id": 43522,
  "name": "Memecore Insectarium Testnet",
  "coin": {
   "name": "Insectarium M",
   "symbol": "M",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.insectarium.memecore.net"
 },
 {
  "id": 46630,
  "name": "Robinhood Chain Testnet",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "robinhood-testnet",
  "quicknode": ".robinhood-testnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 47763,
  "name": "Neo X Mainnet",
  "coin": {
   "name": "Gas",
   "symbol": "GAS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://xexplorer.neo.org",
  "pro": false,
  "drpc": "neo-x",
  "quicknode": null,
  "open": null
 },
 {
  "id": 48898,
  "name": "Zircuit Garfield Testnet",
  "coin": {
   "name": "ETH",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "zircuit-garfield-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 48900,
  "name": "Zircuit Mainnet",
  "coin": {
   "name": "ETH",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "zircuit-mainnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 52014,
  "name": "Electroneum",
  "coin": {
   "name": "Electroneum",
   "symbol": "ETN",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://electroneum.blockscout.com",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.electroneum.com"
 },
 {
  "id": 52401,
  "name": "Quinvium",
  "coin": {
   "name": "Quinvium",
   "symbol": "QU",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.quinvium.com"
 },
 {
  "id": 53302,
  "name": "Superseed Sepolia Testnet",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "superseed-sepolia",
  "quicknode": null,
  "open": null
 },
 {
  "id": 54211,
  "name": "Haqq Chain Testnet",
  "coin": {
   "name": "Islamic Coin",
   "symbol": "ISLMT",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.testedge2.haqq.network",
  "pro": false,
  "drpc": "haqq-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 57057,
  "name": "zkTanenbaum Testnet",
  "coin": {
   "name": "Testnet Syscoin",
   "symbol": "TSYS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer-zk.tanenbaum.io",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc-zk.tanenbaum.io/"
 },
 {
  "id": 57073,
  "name": "Ink",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.inkonchain.com",
  "pro": true,
  "drpc": "ink",
  "quicknode": ".ink-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 59141,
  "name": "Linea Sepolia Testnet",
  "coin": {
   "name": "Linea Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "linea-sepolia",
  "quicknode": null,
  "open": null
 },
 {
  "id": 59144,
  "name": "Linea Mainnet",
  "coin": {
   "name": "Linea Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "linea",
  "quicknode": ".linea-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 59902,
  "name": "Metis Sepolia Testnet",
  "coin": {
   "name": "tMetis",
   "symbol": "tMETIS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://sepolia.metisdevops.link"
 },
 {
  "id": 60808,
  "name": "BOB",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "bob",
  "quicknode": null,
  "open": null
 },
 {
  "id": 61803,
  "name": "Etica Mainnet",
  "coin": {
   "name": "EGAZ",
   "symbol": "EGAZ",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://eticamainnet.eticascan.org"
 },
 {
  "id": 61901,
  "name": "Mova Mainnet V2",
  "coin": null,
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "mova-mainnet-v2",
  "quicknode": null,
  "open": null
 },
 {
  "id": 69420,
  "name": "Alchemy Sepolia",
  "coin": null,
  "etherscan": false,
  "blockscout": "https://alchemy-sepolia.explorer.alchemy.com",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc1.cheesescan.com"
 },
 {
  "id": 69797,
  "name": "OysBio Chain",
  "coin": {
   "name": "OysBio",
   "symbol": "OYS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.oys.bio"
 },
 {
  "id": 77410,
  "name": "RWA Chain Sepolia",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://sepolia-explorer.rwa-chain.io",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://sepolia-rpc.rwa-chain.io"
 },
 {
  "id": 80002,
  "name": "Polygon Amoy Testnet",
  "coin": {
   "name": "POL",
   "symbol": "POL",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "polygon-amoy",
  "quicknode": ".matic-amoy.quiknode.pro/<token>/",
  "open": "https://polygon-amoy-bor-rpc.publicnode.com"
 },
 {
  "id": 80069,
  "name": "Berachain Bepolia Testnet",
  "coin": {
   "name": "Testnet BERA Token",
   "symbol": "BERA",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "berachain-bepolia",
  "quicknode": ".bera-bepolia.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 80094,
  "name": "Berachain Mainnet",
  "coin": {
   "name": "BERA Token",
   "symbol": "BERA",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "berachain",
  "quicknode": ".bera-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 81224,
  "name": "Codex",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "codex",
  "quicknode": null,
  "open": null
 },
 {
  "id": 81457,
  "name": "Blast",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "blast",
  "quicknode": null,
  "open": null
 },
 {
  "id": 84532,
  "name": "Base Sepolia Testnet",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://base-sepolia.blockscout.com",
  "pro": true,
  "drpc": "base-sepolia",
  "quicknode": ".base-sepolia.quiknode.pro/<token>/",
  "open": "https://sepolia.base.org"
 },
 {
  "id": 97476,
  "name": "Doma Testnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer-testnet.doma.xyz",
  "pro": true,
  "drpc": "doma-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 97477,
  "name": "Doma Mainnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.doma.xyz",
  "pro": true,
  "drpc": "doma",
  "quicknode": null,
  "open": null
 },
 {
  "id": 97741,
  "name": "Pepe Unchained",
  "coin": {
   "name": "PEPU",
   "symbol": "PEPU",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://pepuscan.com",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc-pepu-v2-mainnet-0.t.conduit.xyz"
 },
 {
  "id": 98866,
  "name": "Plume Mainnet",
  "coin": {
   "name": "Plume",
   "symbol": "PLUME",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.plume.org",
  "pro": true,
  "drpc": "plume",
  "quicknode": null,
  "open": null
 },
 {
  "id": 98867,
  "name": "Plume Testnet",
  "coin": {
   "name": "Plume",
   "symbol": "PLUME",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://testnet-explorer.plume.org",
  "pro": true,
  "drpc": "plume-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 99801,
  "name": "Kinetiq Elysium Testnet",
  "coin": {
   "name": "HYPE",
   "symbol": "HYPE",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "elysium-testnet",
  "quicknode": ".elysium-testnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 99901,
  "name": "Elysium",
  "coin": {
   "name": "HYPE",
   "symbol": "HYPE",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "elysium",
  "quicknode": ".elysium-mainnet.quiknode.pro/<token>/",
  "open": "https://rpc.elyscan.live"
 },
 {
  "id": 100009,
  "name": "VeChain Mainnet",
  "coin": {
   "name": "VeChain",
   "symbol": "VET",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc-mainnet.vechain.energy"
 },
 {
  "id": 101010,
  "name": "Stability Global Trust Network",
  "coin": {
   "name": "FREE",
   "symbol": "FREE",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.stabilityprotocol.com",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://gtn.stabilityprotocol.com"
 },
 {
  "id": 102030,
  "name": "Creditcoin",
  "coin": {
   "name": "CTC",
   "symbol": "CTC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://creditcoin.blockscout.com",
  "pro": true,
  "drpc": "creditcoin",
  "quicknode": null,
  "open": null
 },
 {
  "id": 102031,
  "name": "Creditcoin Testnet",
  "coin": {
   "name": "Testnet CTC",
   "symbol": "tCTC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://creditcoin-testnet.blockscout.com",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.cc3-testnet.creditcoin.network"
 },
 {
  "id": 102032,
  "name": "Creditcoin Devnet",
  "coin": {
   "name": "Devnet CTC",
   "symbol": "devCTC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://creditcoin-devnet.blockscout.com",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.cc3-devnet.creditcoin.network"
 },
 {
  "id": 127001,
  "name": "Gravity",
  "coin": {
   "name": "Gravity",
   "symbol": "G",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "gravity",
  "quicknode": ".gravity-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 127823,
  "name": "Etherlink Shadownet",
  "coin": {
   "name": "tez",
   "symbol": "XTZ",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://shadownet.explorer.etherlink.com",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://node.shadownet.etherlink.com"
 },
 {
  "id": 167000,
  "name": "Taiko Mainnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "taiko",
  "quicknode": null,
  "open": null
 },
 {
  "id": 167013,
  "name": "Taiko Hoodi",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "taiko-hoodi",
  "quicknode": null,
  "open": null
 },
 {
  "id": 181228,
  "name": "HPP Sepolia Testnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://sepolia-explorer.hpp.io",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://sepolia.hpp.io"
 },
 {
  "id": 190415,
  "name": "HPP Mainnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.hpp.io",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://mainnet.hpp.io"
 },
 {
  "id": 202601,
  "name": "Ronin Saigon Testnet",
  "coin": {
   "name": "Ronin",
   "symbol": "RON",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://saigon-explorer.roninchain.com",
  "pro": true,
  "drpc": "ronin-saigon",
  "quicknode": null,
  "open": null
 },
 {
  "id": 205205,
  "name": "Auroria Testnet",
  "coin": {
   "name": "tSTRAX",
   "symbol": "tSTRAX",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://auroria.explorer.xertra.com",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://auroria.rpc.xertra.com"
 },
 {
  "id": 222888,
  "name": "Moca Chain Testnet",
  "coin": {
   "name": "MOCA",
   "symbol": "MOCA",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://testnet-scan.mocachain.org",
  "pro": true,
  "drpc": null,
  "quicknode": ".moca-testnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 314159,
  "name": "Filecoin Calibration Testnet",
  "coin": {
   "name": "testnet filecoin",
   "symbol": "tFIL",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://filecoin-testnet.blockscout.com",
  "pro": true,
  "drpc": "filecoin-calibration",
  "quicknode": null,
  "open": null
 },
 {
  "id": 320261,
  "name": "Numen Testnet",
  "coin": {
   "name": "Testnet Numen",
   "symbol": "tNUMN",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://testnet.rpc.numen-network.org"
 },
 {
  "id": 323432,
  "name": "World Mobile Testnet",
  "coin": {
   "name": "ATestingToken",
   "symbol": "WOMOX",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://testnet-explorer.worldmobile.net",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://worldmobile-testnet.g.alchemy.com/public"
 },
 {
  "id": 421614,
  "name": "Arbitrum Sepolia Testnet",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://arbitrum-sepolia.blockscout.com",
  "pro": true,
  "drpc": "arbitrum-sepolia",
  "quicknode": ".arbitrum-sepolia.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 482120,
  "name": "Bitcoin Swap",
  "coin": {
   "name": "Bitcoin Swap",
   "symbol": "BTCw",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.btcw.tech",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.btcw.tech"
 },
 {
  "id": 511111,
  "name": "Alpha Chain Testnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://testnet-scan.goalpha.org",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://testnet-rpc.goalpha.org"
 },
 {
  "id": 534352,
  "name": "Scroll",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://scrollscan.com",
  "pro": true,
  "drpc": "scroll",
  "quicknode": ".scroll-mainnet.quiknode.pro/<token>/",
  "open": "https://rpc.scroll.io"
 },
 {
  "id": 560048,
  "name": "Ethereum Hoodi Testnet",
  "coin": {
   "name": "Hoodi Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://eth-hoodi.blockscout.com",
  "pro": true,
  "drpc": "hoodi",
  "quicknode": ".ethereum-hoodi.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 612044,
  "name": "Cross Testnet",
  "coin": {
   "name": "CROSS",
   "symbol": "CROSS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://testnet.crossscan.io",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://testnet.onechain.nexus:22001"
 },
 {
  "id": 612055,
  "name": "Cross Mainnet",
  "coin": {
   "name": "CROSS",
   "symbol": "CROSS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://www.crossscan.io",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://mainnet.onechain.nexus:22001"
 },
 {
  "id": 660279,
  "name": "Xai Mainnet",
  "coin": {
   "name": "Xai",
   "symbol": "XAI",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.xai-chain.net",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://xai-chain.net/rpc"
 },
 {
  "id": 685685,
  "name": "Gensyn Testnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://gensyn-testnet.explorer.alchemy.com",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://gensyn-testnet.g.alchemy.com/public"
 },
 {
  "id": 685689,
  "name": "Gensyn",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://gensyn-mainnet.explorer.alchemy.com",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc-gensyn-mainnet.t.conduit.xyz"
 },
 {
  "id": 688689,
  "name": "Pharos Atlantic Testnet",
  "coin": {
   "name": "PHRS",
   "symbol": "PHRS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "pharos-atlantic-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 737373,
  "name": "Katana Bokuto",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc-bokuto.katanarpc.com"
 },
 {
  "id": 743111,
  "name": "Hemi Sepolia",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "hemi-testnet",
  "quicknode": ".hemi-testnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 747474,
  "name": "Katana Mainnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": null,
  "pro": false,
  "drpc": "katana",
  "quicknode": ".katana-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 763373,
  "name": "Ink Sepolia",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer-sepolia.inkonchain.com",
  "pro": true,
  "drpc": "ink-sepolia",
  "quicknode": ".ink-sepolia.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 808813,
  "name": "BOB Sepolia",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "bob-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 812242,
  "name": "Codex Testnet",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "codex-testnet",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1234571,
  "name": "Primium Testnet",
  "coin": {
   "name": "DEX",
   "symbol": "DEX",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer-testnet.codexnetwork.org",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://node1-testnet.codexnetwork.org"
 },
 {
  "id": 1440000,
  "name": "XRPL EVM Sidechain",
  "coin": {
   "name": "XRP",
   "symbol": "XRP",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "xrpl",
  "quicknode": ".xrplevm-mainnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 1449000,
  "name": "XRPL EVM Sidechain Testnet",
  "coin": {
   "name": "XRP",
   "symbol": "XRP",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": null,
  "quicknode": ".xrplevm-testnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 3441006,
  "name": "Manta Pacific Sepolia Testnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "manta-pacific-sepolia",
  "quicknode": null,
  "open": null
 },
 {
  "id": 5042002,
  "name": "Arc Testnet",
  "coin": {
   "name": "USDC",
   "symbol": "USDC",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://testnet.arcscan.app",
  "pro": true,
  "drpc": "arc-testnet",
  "quicknode": ".arc-testnet.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 5201420,
  "name": "Electroneum Testnet",
  "coin": {
   "name": "Electroneum",
   "symbol": "ETN",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://electroneum-testnet.blockscout.com",
  "pro": true,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.ankr.com/electroneum_testnet"
 },
 {
  "id": 5318007,
  "name": "Reactive Network Lasna",
  "coin": {
   "name": "Lasna React",
   "symbol": "lREACT",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://lasna-api.reactscan.net",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://lasna-rpc.rnk.dev"
 },
 {
  "id": 5734951,
  "name": "Jovay Mainnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "jovay",
  "quicknode": null,
  "open": null
 },
 {
  "id": 7777777,
  "name": "Zora",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.zora.energy",
  "pro": false,
  "drpc": "zora",
  "quicknode": null,
  "open": null
 },
 {
  "id": 11142220,
  "name": "Celo Sepolia Testnet",
  "coin": {
   "name": "CELO",
   "symbol": "CELO",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://celo-sepolia.blockscout.com",
  "pro": true,
  "drpc": "celo-sepolia",
  "quicknode": null,
  "open": null
 },
 {
  "id": 11155111,
  "name": "Ethereum Sepolia Testnet",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://eth-sepolia.blockscout.com",
  "pro": true,
  "drpc": "sepolia",
  "quicknode": ".ethereum-sepolia.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 11155420,
  "name": "OP Sepolia Testnet",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": true,
  "blockscout": "https://testnet-explorer.optimism.io",
  "pro": true,
  "drpc": "optimism-sepolia",
  "quicknode": ".optimism-sepolia.quiknode.pro/<token>/",
  "open": null
 },
 {
  "id": 11155931,
  "name": "RISE Testnet",
  "coin": {
   "name": "RISE Testnet Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.testnet.riselabs.xyz",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://testnet.riselabs.xyz"
 },
 {
  "id": 12227332,
  "name": "Neo X Testnet T4",
  "coin": {
   "name": "Gas",
   "symbol": "GAS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://xt4scan.ngd.network",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://testnet.rpc.banelabs.org/"
 },
 {
  "id": 20180427,
  "name": "Stability Testnet",
  "coin": {
   "name": "FREE",
   "symbol": "FREE",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.testnet.stabilityprotocol.com",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://free.testnet.stabilityprotocol.com"
 },
 {
  "id": 245022934,
  "name": "Neon",
  "coin": {
   "name": "Neon",
   "symbol": "NEON",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://neon.blockscout.com",
  "pro": true,
  "drpc": "neon-evm",
  "quicknode": null,
  "open": null
 },
 {
  "id": 728126428,
  "name": "Tron Mainnet",
  "coin": {
   "name": "Tron",
   "symbol": "TRX",
   "decimals": 6
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "tron",
  "quicknode": null,
  "open": null
 },
 {
  "id": 999999999,
  "name": "Zora Sepolia Testnet",
  "coin": {
   "name": "Sepolia Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://sepolia.explorer.zora.energy",
  "pro": false,
  "drpc": "zora-sepolia",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1213549903,
  "name": "Mirasmanda",
  "coin": {
   "name": "Gas",
   "symbol": "GAS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://blockscout-backend.evm.mirasmanda.uz",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.evm.mirasmanda.uz"
 },
 {
  "id": 1215655279,
  "name": "Mirasmanda UAT Testnet",
  "coin": {
   "name": "Gas",
   "symbol": "GAS",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://blockscout-backend-uat.evm.mirasmanda.uz",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc-uat.evm.mirasmanda.uz"
 },
 {
  "id": 1313161554,
  "name": "Aurora Mainnet",
  "coin": {
   "name": "Ether",
   "symbol": "ETH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.mainnet.aurora.dev",
  "pro": false,
  "drpc": "aurora",
  "quicknode": null,
  "open": null
 },
 {
  "id": 1666600000,
  "name": "Harmony Mainnet Shard 0",
  "coin": {
   "name": "ONE",
   "symbol": "ONE",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "harmony-0",
  "quicknode": null,
  "open": null
 },
 {
  "id": 2494104990,
  "name": "Tron Shasta",
  "coin": {
   "name": "Tron",
   "symbol": "TRX",
   "decimals": 6
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "tron-shasta",
  "quicknode": null,
  "open": null
 },
 {
  "id": 3448148188,
  "name": "Tron Nile",
  "coin": {
   "name": "Tron",
   "symbol": "TRX",
   "decimals": 6
  },
  "etherscan": false,
  "blockscout": null,
  "pro": false,
  "drpc": "tron-nile",
  "quicknode": null,
  "open": null
 },
 {
  "id": 60531373273,
  "name": "Latheon Testnet",
  "coin": {
   "name": "Latheon Test Token",
   "symbol": "LTH",
   "decimals": 18
  },
  "etherscan": false,
  "blockscout": "https://explorer.testnet.latheon.xyz",
  "pro": false,
  "drpc": null,
  "quicknode": null,
  "open": "https://rpc.testnet.latheon.xyz"
 }
]
