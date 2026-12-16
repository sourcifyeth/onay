// One chain, as the app reads it. `chainsOf` in rpc/sources.ts builds it
// from the chain list and the RPC settings of the user.

export type ChainConfig = {
  id: number
  name: string
  // 'helios': the light client checks each answer with a proof.
  // 'rpc': the answers come from the endpoint without a check.
  mode: 'helios' | 'rpc'
  // The endpoint that the app uses for the chain. Empty: the chain has no
  // RPC yet. In Helios mode, it must have `eth_getProof`.
  executionRpc: string
  // The headers of each request to the endpoint. RPC mode only.
  headers?: { name: string; value: string }[]
  // RPC mode only: up to two more endpoints of the chain, each on another
  // host. The app sends each read to them too and compares the answers.
  more?: { url: string; headers?: { name: string; value: string }[] }[]
  // Helios mode only: a beacon node with the light client API.
  consensusRpc?: string
  // Added by the user: the chain is not in the list of Sourcify.
  custom?: boolean
  // The block explorers, as https URLs. Not set: the built-in host for
  // the chain id, if any. Empty: no such explorer for this chain.
  etherscan?: string
  blockscout?: string
  // Set only if the API of the Blockscout instance is on another host.
  blockscoutApi?: string
  // The PRO API gateway of Blockscout has the chain.
  blockscoutPro?: boolean
}
