# Code Red

Ambient music and visuals played by the world's risk signals. Live at https://linglab.org/codered/

- `index.html`: the music engine, the guided steps, the workshop and the behind-the-scenes panel
- `feeds.js`: the real feeds
- `cams.js`: the live camera collage (WebGL2)

**Feeds**

| Feed | Source | How it arrives |
|---|---|---|
| Bluesky posts | Jetstream | Live in the page, posts per second only |
| Wikipedia edits | Wikimedia EventStreams | Live in the page, human edits as a z-score |
| Exploited vulnerabilities | CISA KEV | Read by the page every hour |
| GPR monthly; AI-GPR threats and acts (7-day means) | Caldara and Iacoviello | `feeds.json` |
| News volume and tone | GDELT DOC 2.0 | `feeds.json` |
| ACLED events | | Simulated (needs a registered account) |
| Doomsday Clock | Bulletin of the Atomic Scientists | Typed in by hand each January |

`scripts/fetch_feeds.py` refreshes `feeds.json`. If a source fails, its last good value is kept and the page marks it stale.

GPR: Caldara, Dario and Matteo Iacoviello (2022), "Measuring Geopolitical Risk," American Economic Review 112(4).

**Cameras.** Live public highway cameras streamed by Caltrans (https://cwwp2.dot.ca.gov). Nothing is recorded or stored. Blank or frozen cameras are skipped. To change the pool, edit the list at the top of `cams.js`.
