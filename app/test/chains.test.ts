import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  builtInChain,
  DEFAULT_CHAINS,
  differsFromBuiltIn,
  isExplorerField,
  loadChains,
  resetField,
  type ChainConfig,
} from '../src/chainList.ts'

const mainnet = DEFAULT_CHAINS[0]

test('a fresh install has the built-in chains with their explorers', () => {
  const chains = loadChains(null)
  assert.deepEqual(chains, DEFAULT_CHAINS)
  assert.equal(mainnet.etherscan, 'https://etherscan.io')
  assert.equal(mainnet.blockscout, 'https://eth.blockscout.com')
  assert.deepEqual(
    chains.map((chain) => [chain.id, chain.etherscan, chain.blockscout]),
    [
      [1, 'https://etherscan.io', 'https://eth.blockscout.com'],
      [11155111, 'https://sepolia.etherscan.io', 'https://eth-sepolia.blockscout.com'],
      [560048, 'https://hoodi.etherscan.io', 'https://eth-hoodi.blockscout.com'],
      [42161, 'https://arbiscan.io', 'https://arbitrum.blockscout.com'],
    ],
  )
})

test('the chains survive a reload', () => {
  const edited: ChainConfig = { ...mainnet, executionRpc: 'https://my.node', blockscout: 'https://scout.example' }
  const custom: ChainConfig = {
    id: 777,
    name: 'Mine',
    mode: 'rpc',
    executionRpc: 'https://rpc.mine',
    custom: true,
    blockscout: 'https://scout.mine',
    blockscoutApi: 'https://api.scout.mine',
  }
  const chains = loadChains(JSON.stringify([edited, custom]))
  assert.deepEqual(chains[0], edited)
  assert.deepEqual(chains.at(-1), custom)
  assert.equal(chains.length, DEFAULT_CHAINS.length + 1)
})

test('an older save without the explorer fields gets the defaults', () => {
  const old: Partial<ChainConfig> = { ...mainnet }
  delete old.etherscan
  delete old.blockscout
  const chains = loadChains(JSON.stringify([{ ...old, executionRpc: 'https://my.node' }]))
  assert.equal(chains[0].executionRpc, 'https://my.node')
  assert.equal(chains[0].etherscan, 'https://etherscan.io')
  assert.equal(chains[0].blockscout, 'https://eth.blockscout.com')
})

test('an explorer that the user turned off stays off', () => {
  const chains = loadChains(JSON.stringify([{ ...mainnet, etherscan: '' }]))
  assert.equal(chains[0].etherscan, '')
  assert.equal(chains[0].blockscout, 'https://eth.blockscout.com')
})

test('a bad explorer value is dropped, not the chain', () => {
  const custom = { id: 777, name: 'Mine', mode: 'rpc', executionRpc: 'https://rpc.mine', custom: true }
  const chains = loadChains(
    JSON.stringify([
      { ...mainnet, etherscan: 'http://etherscan.io', blockscout: 42 },
      { ...custom, blockscout: 'javascript:alert(1)', blockscoutApi: 'https://api.scout.mine' },
    ]),
  )
  // The built-in chain gets its defaults back.
  assert.equal(chains[0].etherscan, 'https://etherscan.io')
  assert.equal(chains[0].blockscout, 'https://eth.blockscout.com')
  const mine = chains.at(-1)!
  assert.equal(mine.id, 777)
  assert.equal(mine.blockscout, undefined)
  assert.equal(mine.blockscoutApi, 'https://api.scout.mine')
})

test('a bad save gives the defaults', () => {
  assert.deepEqual(loadChains('not json'), DEFAULT_CHAINS)
  assert.deepEqual(loadChains('{"id":1}'), DEFAULT_CHAINS)
  assert.deepEqual(loadChains('[{"id":"1"}, null, 5]'), DEFAULT_CHAINS)
})

test('isExplorerField takes an empty value or an https URL', () => {
  assert.ok(isExplorerField(''))
  assert.ok(isExplorerField('https://scout.example'))
  assert.ok(!isExplorerField('http://scout.example'))
  assert.ok(!isExplorerField('scout.example'))
  assert.ok(!isExplorerField('https://a b'))
})

const sepolia = DEFAULT_CHAINS[1]

test('Sepolia reads the chain through Helios, from the Nimbus node', () => {
  assert.equal(sepolia.id, 11155111)
  assert.equal(sepolia.mode, 'helios')
  assert.equal(sepolia.consensusRpc, 'http://unstable.sepolia.beacon-api.nimbus.team')
})

test('a saved Sepolia with the retired publicnode endpoint takes the current default', () => {
  const saved: ChainConfig = {
    ...sepolia,
    executionRpc: 'https://my.node',
    consensusRpc: 'https://ethereum-sepolia-beacon-api.publicnode.com',
  }
  assert.deepEqual(loadChains(JSON.stringify([saved]))[1], { ...sepolia, executionRpc: 'https://my.node' })
})

test('a saved Sepolia with an endpoint of the user keeps it', () => {
  const saved: ChainConfig = { ...sepolia, consensusRpc: 'https://my.node/beacon' }
  assert.deepEqual(loadChains(JSON.stringify([saved]))[1], saved)
})

test('the retired endpoint changes only on its own chain', () => {
  const saved: ChainConfig = { ...mainnet, consensusRpc: 'https://ethereum-sepolia-beacon-api.publicnode.com' }
  assert.equal(loadChains(JSON.stringify([saved]))[0].consensusRpc, saved.consensusRpc)
})

test('Mainnet reads the chain from the BlockRazor endpoint', () => {
  assert.equal(mainnet.id, 1)
  assert.equal(mainnet.executionRpc, 'https://eth.blockrazor.xyz')
})

test('a saved Mainnet with the retired dRPC endpoint takes the current default', () => {
  const saved: ChainConfig = { ...mainnet, executionRpc: 'https://eth.drpc.org', blockscout: 'https://scout.example' }
  assert.deepEqual(loadChains(JSON.stringify([saved]))[0], { ...mainnet, blockscout: 'https://scout.example' })
})

test('a saved Sepolia with the retired Tenderly endpoint takes the current default', () => {
  const saved: ChainConfig = { ...sepolia, executionRpc: 'https://sepolia.gateway.tenderly.co' }
  assert.deepEqual(loadChains(JSON.stringify([saved]))[1], sepolia)
})

test('a saved chain with an execution endpoint of the user keeps it', () => {
  for (const executionRpc of ['https://my.node', 'https://lb.drpc.org/ethereum/my-key', 'https://eth.drpc.org/']) {
    const saved: ChainConfig = { ...mainnet, executionRpc }
    assert.equal(loadChains(JSON.stringify([saved]))[0].executionRpc, executionRpc)
  }
})

test('the retired execution endpoint changes only on its own chain', () => {
  const saved: ChainConfig = { ...sepolia, executionRpc: 'https://eth.drpc.org' }
  assert.equal(loadChains(JSON.stringify([saved]))[1].executionRpc, 'https://eth.drpc.org')
  const custom: ChainConfig = { id: 777, name: 'Mine', mode: 'rpc', executionRpc: 'https://eth.drpc.org', custom: true }
  assert.equal(loadChains(JSON.stringify([custom])).at(-1)?.executionRpc, 'https://eth.drpc.org')
})

test('builtInChain gives the defaults of a built-in chain', () => {
  const edited: ChainConfig = { ...sepolia, consensusRpc: 'https://lodestar.example', etherscan: '' }
  assert.deepEqual(builtInChain(edited), sepolia)
})

test('builtInChain gives nothing for a chain of the user', () => {
  const custom: ChainConfig = { id: 777, name: 'Mine', mode: 'rpc', executionRpc: 'https://rpc.mine', custom: true }
  assert.equal(builtInChain(custom), undefined)
})

test('a built-in chain without edits differs in no field', () => {
  const fields = ['executionRpc', 'consensusRpc', 'etherscan', 'blockscout', 'blockscoutApi'] as const
  for (const chain of DEFAULT_CHAINS) for (const field of fields) assert.ok(!differsFromBuiltIn(chain, field))
})

test('a changed endpoint differs from the built-in setting', () => {
  assert.ok(differsFromBuiltIn({ ...sepolia, consensusRpc: 'https://lodestar.example' }, 'consensusRpc'))
  assert.ok(differsFromBuiltIn({ ...sepolia, executionRpc: 'https://my.node' }, 'executionRpc'))
  assert.ok(!differsFromBuiltIn({ ...sepolia, executionRpc: 'https://my.node' }, 'consensusRpc'))
})

test('a turned-off or changed explorer differs from the built-in setting', () => {
  assert.ok(differsFromBuiltIn({ ...mainnet, etherscan: '' }, 'etherscan'))
  assert.ok(differsFromBuiltIn({ ...mainnet, blockscoutApi: 'https://api.example' }, 'blockscoutApi'))
})

test('an explorer field that is not set means the built-in setting', () => {
  const { etherscan: _, ...bare } = mainnet
  assert.ok(!differsFromBuiltIn(bare, 'etherscan'))
  assert.ok(!differsFromBuiltIn({ ...mainnet, blockscoutApi: '' }, 'blockscoutApi'))
})

test('a chain of the user has no built-in setting to reset to', () => {
  const custom: ChainConfig = { id: 777, name: 'Mine', mode: 'rpc', executionRpc: 'https://rpc.mine', custom: true }
  assert.ok(!differsFromBuiltIn(custom, 'executionRpc'))
  assert.deepEqual(resetField(custom, 'executionRpc'), custom)
})

test('resetField sets one field back and keeps the others', () => {
  const edited: ChainConfig = { ...sepolia, executionRpc: 'https://my.node', consensusRpc: 'https://lodestar.example' }
  assert.deepEqual(resetField(edited, 'consensusRpc'), { ...sepolia, executionRpc: 'https://my.node' })
})

test('resetField removes a field that has no built-in setting', () => {
  const reset = resetField({ ...mainnet, blockscoutApi: 'https://api.example' }, 'blockscoutApi')
  assert.deepEqual(reset, mainnet)
  assert.ok(!('blockscoutApi' in reset))
})
