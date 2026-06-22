## Foundry

**Foundry is a blazing fast, portable and modular toolkit for Ethereum application development written in Rust.**

Foundry consists of:

- **Forge**: Ethereum testing framework (like Truffle, Hardhat and DappTools).
- **Cast**: Swiss army knife for interacting with EVM smart contracts, sending transactions and getting chain data.
- **Anvil**: Local Ethereum node, akin to Ganache, Hardhat Network.
- **Chisel**: Fast, utilitarian, and verbose solidity REPL.

## Documentation

https://book.getfoundry.sh/

## Usage

### Build

```shell
$ forge build
```

### Test

```shell
$ forge test
```

### Format

```shell
$ forge fmt
```

### Gas Snapshots

```shell
$ forge snapshot
```

### Anvil

```shell
$ anvil
```

### Deploy

BSC mainnet. The **deployer** broadcasts the transaction; **owner** is set on the proxy via `initialize`.

| Role | Address |
|------|---------|
| Deployer (`--account`) | `0x4336eB2581CbF178b0730F4BEa19dfce4978A71A` |
| Owner / admin (`OWNER`) | `0xcd4eb82cfc16d5785b4f7e3bfc255e735e79f39c` |
| USDT destination (`DESTINATION`) | `0x73ec1A6A3aB4B753F6b963c5f035133149D772f7` |

One-time: import the deployer key into an encrypted Foundry wallet (prompts for key and password; never pass the key on the command line):

```shell
cast wallet import deployer --interactive
```

Deploy:

```shell
export OWNER=0xcd4eb82cfc16d5785b4f7e3bfc255e735e79f39c
export DESTINATION=0x73ec1A6A3aB4B753F6b963c5f035133149D772f7
export RATE=0   # optional; 0 uses default 0.70 USDT per CL8Y

forge script script/Deploy.s.sol:DeployScript \
  --rpc-url https://bsc-dataseed.binance.org/ \
  --account deployer \
  --broadcast \
  --chain-id 56
```

Forge prompts for the deployer wallet password when signing. Deploys the implementation, ERC1967 proxy, and calls `initialize`.

### Cast

```shell
$ cast <subcommand>
```

### Help

```shell
$ forge --help
$ anvil --help
$ cast --help
```
