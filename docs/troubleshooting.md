# Settings and troubleshooting

## Limits (fail-fast)

| Limit | Value | Set in |
|---|---|---|
| Steps per task | 25 | sidebar Settings |
| Time per task | 10 minutes | sidebar Settings |
| Length of one reply | 4096 tokens | fixed |

## Problems

**"Cannot reach the model".** The model server isn't running, or the address in the sidebar Settings is wrong.
The default is `http://127.0.0.1:8090/v1`.

**It keeps repeating itself.** Small models sometimes loop. The limits above cut it off.
