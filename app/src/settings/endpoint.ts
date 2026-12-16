// One JSON-RPC call to an endpoint that the user gives, for the test
// before the app saves it.

import { rpcRequest } from '../gates/helios.ts'
import type { EndpointCall } from '../rpc/check.ts'

export const callEndpoint: EndpointCall = (endpoint, method, params) =>
  rpcRequest({ executionRpc: endpoint.url, headers: endpoint.headers }, method, params)
