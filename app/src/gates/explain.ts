// The errors of Helios in words that name the endpoint at fault and point
// to the settings. No platform calls in here, so the tests run it as it is.

import type { ChainConfig } from '../chainList.ts'
import { hideUrls, hostOf } from '../url.ts'

// True for the error of an endpoint that limits the number of requests.
export const isRateLimit = (message: string) => /rate limit|too many requests|\b429\b/i.test(message)

// An error of a chain read. Helios asks the execution endpoint for a proof
// at its own head block. Some endpoints serve proofs for their newest block
// only, or need a key for older blocks. Both errors come from the
// execution endpoint, so say so. The URL of the endpoint can hold a key,
// so the message keeps only the host of each URL.
export function explainProofError(error: string, chain: ChainConfig): string {
  const message = hideUrls(error)
  const execution = hostOf(chain.executionRpc)
  if (/proof window/i.test(message)) {
    return `${execution} serves proofs for its newest block only, and Helios is a few blocks behind it. Choose an execution endpoint that serves eth_getProof for recent blocks, in the settings.`
  }
  // A review reads many accounts and slots, each with its proof. A public
  // endpoint with no key refuses them after some requests.
  if (isRateLimit(message)) {
    return `${execution} limits the number of requests, and it refused the reads of this review. Choose an execution endpoint with your own key, in the settings, and send the request again. The endpoint says: ${message}`
  }
  if (/archive/i.test(message)) {
    return `${execution} needs a key for this block. Choose another execution endpoint in the settings.`
  }
  return message
}

// An error of the sync. The bootstrap comes from the consensus endpoint.
// A 404 there means that it serves no light-client data, whatever its
// message says about the checkpoint. Any other failure keeps the message
// of Helios, for diagnosis. The first block comes from the execution
// endpoint.
export function explainSyncError(error: string, chain: ChainConfig): string {
  const message = hideUrls(error)
  if (/resolve initial (latest|finalized) block: .*error sending request/i.test(message)) {
    return `${hostOf(chain.executionRpc)} gave no answer. Check your internet connection.`
  }
  if (!/could not fetch bootstrap/i.test(message)) return message
  const consensus = chain.consensusRpc ? hostOf(chain.consensusRpc) : 'the consensus endpoint'
  if (/status: 404\b/.test(message)) {
    return `${consensus} answered 404 to the light-client bootstrap: it serves no light-client data for this checkpoint. Choose a consensus endpoint with the beacon light client API, in the settings.`
  }
  return `${consensus} did not serve the light-client bootstrap. Check the consensus endpoint in the settings. Helios says: ${message}`
}
