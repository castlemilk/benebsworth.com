# Benchmark summary: Micropod HVF v0.24.0 -> v0.24.2 (15 Dec 2026)

## Hosts and builds

- **Gamma-128GB:** Apple M5 Max (18 CPU cores, 128 GiB unified memory, macOS 26.5.1), 16 vCPU / 47 GiB shared HVF machine, Linux `7.3.5-micropod-cc` arm64 (16 KiB pages), `osDiskFlush=fsync`, cache disk `barrier`, Docker Engine API `1.47`.
- **Gamma-64GB:** Apple Silicon (12 CPU cores, 64 GiB unified memory, macOS 26.5.1), 12 vCPU / 10 GiB shared HVF machine, `diskFlush=barrier` on both disks.
- **Commits:** `v0.24.0` (`6f683a8ed5c8`), `v0.24.1` (`59ebd5d92f2f`, PR #436 + PR #437), `v0.24.2` (`9a716799d4a7`, PR #443 + PR #444).
- **Raw JSON receipt:** [docs/benchmarks/2026-12-15/async-blk-flush-and-v0242-live.json](https://github.com/castlemilk/micropod/blob/master/docs/benchmarks/2026-12-15/async-blk-flush-and-v0242-live.json)

## Suite 1: Controlled back-to-back ext4 A/B (`v0.24.1` vs `v0.24.2`)

5-second run on idle `Gamma-128GB` inside ephemeral `golang:1.27.4` (`-v /data` ext4 volume): 4x 4 KiB `O_DIRECT` random readers (64 MiB file) + 8x 4 KiB `Pwrite+Fsync` writers.

| Metric (`disk.ext4` / `vda`) | `v0.24.1` (4q sync) | `v0.24.2` Run 1 | `v0.24.2` Run 2 | Delta (`->` Run 2) |
| --- | ---: | ---: | ---: | ---: |
| `O_DIRECT` random read IOPS | 36,075 | 44,582 | 46,344 | +28.5% |
| `O_DIRECT` read avg / p50 | 0.110 / 0.088 ms | 0.089 / 0.067 ms | 0.085 / 0.069 ms | -22.4% / -21.6% |
| `O_DIRECT` read p95 / p99 | 0.226 / 0.356 ms | 0.164 / 0.263 ms | 0.165 / 0.259 ms | -27.0% / -27.2% |
| Write + `fsync` p99 | 1.779 ms | 2.352 ms | 1.632 ms | -8.3% |
| Guest `vda` `readAvgMs` / `writeAvgMs` (eBPF) | 0.103 / 0.344 ms | 0.082 / 0.296 ms | 0.078 / 0.208 ms | -23.8% / -39.5% |
| Guest `vda` `weightedWaitMs` (eBPF) | 76,814 ms | 74,348 ms | 59,240 ms | -22.9% |
| Guest `VIRTIO_BLK_T_FLUSH` ops | 63,366 | 66,046 | 66,425 | +4.8% |
| Host `fsync()` syscalls | 41,880 | 25,234 | 25,510 | -39.1% |
| Flush coalescing (`flush / sync`) | 1.51x | 2.62x | 2.60x | +72.2% |

## Suite 2: Everyday Docker lifecycle (`Gamma-128GB`, `alpine:3.20`, `n=10`)

| Operation | `v0.24.0` p50 | `v0.24.1` p50 (96% CPU) | `v0.24.2` p50 (p95 / min) |
| --- | ---: | ---: | ---: |
| `GET /_ping` | 0.62 ms | 0.94 ms | 0.29 ms (0.35 / 0.22) |
| `GET /containers/json` | 0.56 ms | 1.04 ms | 0.32 ms (0.47 / 0.25) |
| `GET /images/json` | 2.44 ms | 3.05 ms | 1.65 ms (1.86 / 1.42) |
| `GET /system/df?type=volume` | 88.68 ms | 1.35 ms | 0.43 ms (0.55 / 0.39) |
| `POST /containers/create` | 2.63 ms | 3.68 ms | 1.66 ms (3.81 / 1.41) |
| `POST /containers/{id}/start` | 51.27 ms | 90.21 ms | 37.77 ms (43.45 / 22.25) |
| `DELETE /containers/{id}` | 2.69 ms | 4.33 ms | 1.92 ms (2.51 / 1.83) |
| `POST /containers/{id}/exec` | 0.48 ms | 1.45 ms | 0.40 ms (0.65 / 0.32) |
| `POST /exec/{id}/start` | 4.29 ms | 7.13 ms | 3.08 ms (4.25 / 2.79) |
| Sequential full lifecycle | - | - | 77.95 ms (103.72 / 61.76) |
| 10x concurrent lifecycles (wall) | 393.27 ms | 434.22 ms | 292.99 ms (29.3 ms/ct) |

## Caveats

- During the 5 s `v0.24.2` A/B runs, APFS dirty-checkpoint pauses on the shared SSD still produced single-request max stalls of 110.8-138.2 ms on reads and 111.5-139.6 ms on writes while p50/p95/p99 and sustained IOPS improved 21-29%.
- `v0.24.1` Suite 2 ran under 96% concurrent host CPU while `v0.24.0` and `v0.24.2` ran under lighter load.
- Live soak compared 12 h on `v0.24.1` against ~37 min on `v0.24.2`.
