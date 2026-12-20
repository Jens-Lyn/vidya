# DeutschDive balance simulation

Generated: 2026-12-20T20:29:33.497Z

Seed: **424242** · Rounds per scenario: **1000** · Scenarios: **32** · Total rounds: **32000**

## Model boundaries

- Weighted answer sampling is a player-model assumption, not measured human behavior or a learning forecast.
- The knowledge value is the probability that a sampled answer is produced successfully; other answers score zero.
- Daily category draws depend on startDate and the live date seed; the simulation seed controls answer sampling and practice category draws.
- Daily and practice category selection, Dive/Cruise scoring, progress, and milestone thresholds use the live game-core module.
- Category-specific answer points are preserved; cross-category score differences are not flattened.
- Answer timing is not modeled, so the simulator makes no claims about response-time balance.

## Scenarios

| Schedule | Pool | Game | Profile | Avg. score | P10–P90 | Zero-score | Repeat-answer | Avg. progress | First milestone |
|---|---|---|---|---:|---:|---:|---:|---:|---:|
| daily | schnupper | dive | random | 364.61 | 295–440 | 0% | 0% | 5729.6 m | 100% |
| daily | schnupper | dive | casual | 187.62 | 100–275 | 0.1% | 0% | 2948.31 m | 97.1% |
| daily | schnupper | dive | strategic | 386.92 | 275–495 | 0% | 0% | 6080.17 m | 100% |
| daily | schnupper | dive | expert | 461.44 | 375–545 | 0% | 0.1% | 7251.11 m | 100% |
| daily | schnupper | cruise | random | 317.61 | 260–380 | 0% | 0% | 5444.77 sm | 100% |
| daily | schnupper | cruise | casual | 248.03 | 140–341 | 0.1% | 0% | 4251.93 sm | 96.2% |
| daily | schnupper | cruise | strategic | 329.52 | 240–420 | 0% | 0% | 5648.91 sm | 99.7% |
| daily | schnupper | cruise | expert | 367.51 | 300–440 | 0% | 0% | 6300.16 sm | 100% |
| daily | tief | dive | random | 271.43 | 220–330 | 0% | 0% | 4265.33 m | 100% |
| daily | tief | dive | casual | 149.74 | 85–220 | 0% | 0% | 2352.97 m | 95.7% |
| daily | tief | dive | strategic | 275.85 | 190–355.5 | 0% | 0% | 4334.77 m | 99.9% |
| daily | tief | dive | expert | 331.38 | 250–400 | 0% | 0% | 5207.39 m | 100% |
| daily | tief | cruise | random | 406.68 | 360–460 | 0% | 0% | 6971.64 sm | 100% |
| daily | tief | cruise | casual | 289.96 | 180–400 | 0% | 0% | 4970.74 sm | 98.1% |
| daily | tief | cruise | strategic | 375.89 | 280–460 | 0% | 0.1% | 6443.82 sm | 100% |
| daily | tief | cruise | expert | 424.58 | 360–480 | 0% | 0% | 7278.56 sm | 100% |
| practice | schnupper | dive | random | 390.33 | 325–465 | 0% | 0% | 6133.76 m | 100% |
| practice | schnupper | dive | casual | 204.72 | 115–295 | 0.1% | 0% | 3217.12 m | 97.5% |
| practice | schnupper | dive | strategic | 394.95 | 290–495 | 0% | 0% | 6206.44 m | 100% |
| practice | schnupper | dive | expert | 472.15 | 385–550.5 | 0% | 0% | 7419.57 m | 100% |
| practice | schnupper | cruise | random | 298.24 | 240–360 | 0% | 0% | 5112.72 sm | 100% |
| practice | schnupper | cruise | casual | 232.39 | 140–340 | 0% | 0% | 3983.82 sm | 94.3% |
| practice | schnupper | cruise | strategic | 304.92 | 230–380 | 0% | 0% | 5227.21 sm | 99.9% |
| practice | schnupper | cruise | expert | 347.3 | 280–420 | 0% | 0% | 5953.71 sm | 100% |
| practice | tief | dive | random | 353.22 | 280–425 | 0% | 0% | 5550.6 m | 100% |
| practice | tief | dive | casual | 192.71 | 100–290 | 0% | 0% | 3028.29 m | 97.4% |
| practice | tief | dive | strategic | 353.14 | 245–455 | 0% | 0% | 5549.42 m | 100% |
| practice | tief | dive | expert | 424.17 | 330–520 | 0% | 0% | 6665.53 m | 100% |
| practice | tief | cruise | random | 333.8 | 270–400 | 0% | 0% | 5722.31 sm | 100% |
| practice | tief | cruise | casual | 245.17 | 140–360 | 0% | 0% | 4202.9 sm | 95.7% |
| practice | tief | cruise | strategic | 324.27 | 240–402 | 0% | 0% | 5558.91 sm | 99.7% |
| practice | tief | cruise | expert | 364.4 | 300–440 | 0% | 0% | 6246.85 sm | 100% |

## Player models

| Profile | Knowledge assumption | Dive weights | Cruise weights |
|---|---:|---|---|
| random | 1 | {"10":1,"15":1,"30":1,"60":1,"85":1,"100":1} | {"10":1,"15":1,"30":1,"60":1,"85":1,"100":1} |
| casual | 0.65 | {"10":12,"15":8,"30":4,"60":2,"85":1,"100":0.5} | {"10":12,"15":8,"30":4,"60":2,"85":1,"100":0.5} |
| strategic | 0.85 | {"10":0.5,"15":1,"30":2,"60":4,"85":8,"100":12} | {"10":12,"15":8,"30":4,"60":2,"85":1,"100":0.5} |
| expert | 0.95 | {"10":0.25,"15":0.5,"30":1,"60":3,"85":8,"100":16} | {"10":16,"15":12,"30":6,"60":3,"85":1,"100":0.25} |

## Category exposure

Rates are the percentage of rounds in which the daily or practice selector chose the category. Full rates and tier distributions are in the JSON report.

- **daily / schnupper / dive / random** — highest: obst 95.2%, tiere 85.6%, lebensmittel 84.4%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / dive / casual** — highest: obst 95.2%, tiere 85.6%, lebensmittel 84.4%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / dive / strategic** — highest: obst 95.2%, tiere 85.6%, lebensmittel 84.4%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / dive / expert** — highest: obst 95.2%, tiere 85.6%, lebensmittel 84.4%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / cruise / random** — highest: obst 95.2%, tiere 85.6%, lebensmittel 84.4%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / cruise / casual** — highest: obst 95.2%, tiere 85.6%, lebensmittel 84.4%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / cruise / strategic** — highest: obst 95.2%, tiere 85.6%, lebensmittel 84.4%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / cruise / expert** — highest: obst 95.2%, tiere 85.6%, lebensmittel 84.4%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / tief / dive / random** — highest: modalverb 99.7%, reflexiv 96.4%, verbpraep 94.8%; lowest: die 4.7%, adjektive 8.2%, umlaut 9%
- **daily / tief / dive / casual** — highest: modalverb 99.7%, reflexiv 96.4%, verbpraep 94.8%; lowest: die 4.7%, adjektive 8.2%, umlaut 9%
- **daily / tief / dive / strategic** — highest: modalverb 99.7%, reflexiv 96.4%, verbpraep 94.8%; lowest: die 4.7%, adjektive 8.2%, umlaut 9%
- **daily / tief / dive / expert** — highest: modalverb 99.7%, reflexiv 96.4%, verbpraep 94.8%; lowest: die 4.7%, adjektive 8.2%, umlaut 9%
- **daily / tief / cruise / random** — highest: modalverb 99.7%, reflexiv 96.4%, verbpraep 94.8%; lowest: die 4.7%, adjektive 8.2%, umlaut 9%
- **daily / tief / cruise / casual** — highest: modalverb 99.7%, reflexiv 96.4%, verbpraep 94.8%; lowest: die 4.7%, adjektive 8.2%, umlaut 9%
- **daily / tief / cruise / strategic** — highest: modalverb 99.7%, reflexiv 96.4%, verbpraep 94.8%; lowest: die 4.7%, adjektive 8.2%, umlaut 9%
- **daily / tief / cruise / expert** — highest: modalverb 99.7%, reflexiv 96.4%, verbpraep 94.8%; lowest: die 4.7%, adjektive 8.2%, umlaut 9%
- **practice / schnupper / dive / random** — highest: der 49.3%, obst 49.3%, b 49%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **practice / schnupper / dive / casual** — highest: der 49.3%, obst 49.3%, b 49%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **practice / schnupper / dive / strategic** — highest: der 49.3%, obst 49.3%, b 49%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **practice / schnupper / dive / expert** — highest: der 49.3%, obst 49.3%, b 49%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **practice / schnupper / cruise / random** — highest: der 49.3%, obst 49.3%, b 49%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **practice / schnupper / cruise / casual** — highest: der 49.3%, obst 49.3%, b 49%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **practice / schnupper / cruise / strategic** — highest: der 49.3%, obst 49.3%, b 49%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **practice / schnupper / cruise / expert** — highest: der 49.3%, obst 49.3%, b 49%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **practice / tief / dive / random** — highest: trennbar 34.1%, lebensmittel 34%, obst 33.9%; lowest: umlaut 29.2%, s 29.7%, modalverb 29.7%
- **practice / tief / dive / casual** — highest: trennbar 34.1%, lebensmittel 34%, obst 33.9%; lowest: umlaut 29.2%, s 29.7%, modalverb 29.7%
- **practice / tief / dive / strategic** — highest: trennbar 34.1%, lebensmittel 34%, obst 33.9%; lowest: umlaut 29.2%, s 29.7%, modalverb 29.7%
- **practice / tief / dive / expert** — highest: trennbar 34.1%, lebensmittel 34%, obst 33.9%; lowest: umlaut 29.2%, s 29.7%, modalverb 29.7%
- **practice / tief / cruise / random** — highest: trennbar 34.1%, lebensmittel 34%, obst 33.9%; lowest: umlaut 29.2%, s 29.7%, modalverb 29.7%
- **practice / tief / cruise / casual** — highest: trennbar 34.1%, lebensmittel 34%, obst 33.9%; lowest: umlaut 29.2%, s 29.7%, modalverb 29.7%
- **practice / tief / cruise / strategic** — highest: trennbar 34.1%, lebensmittel 34%, obst 33.9%; lowest: umlaut 29.2%, s 29.7%, modalverb 29.7%
- **practice / tief / cruise / expert** — highest: trennbar 34.1%, lebensmittel 34%, obst 33.9%; lowest: umlaut 29.2%, s 29.7%, modalverb 29.7%

## Tier distribution

| Schedule | Pool | Game | Profile | Awarded tiers (share of answers) |
|---|---|---|---|---|
| daily | schnupper | dive | random | 10: 2.67%, 15: 3.07%, 30: 34.59%, 60: 40.63%, 85: 16.24%, 100: 2.8% |
| daily | schnupper | dive | casual | 10: 4.43%, 15: 4.89%, 30: 29.51%, 60: 20.94%, 85: 4.43%, 100: 0.44%, miss: 35.36% |
| daily | schnupper | dive | strategic | 10: 0.26%, 15: 0.83%, 30: 16.27%, 60: 35%, 85: 25.14%, 100: 7.87%, miss: 14.63% |
| daily | schnupper | dive | expert | 10: 0.33%, 15: 0.7%, 30: 12.31%, 60: 36.14%, 85: 33.23%, 100: 12.16%, miss: 5.13% |
| daily | schnupper | cruise | random | 10: 2.84%, 20: 16.27%, 40: 41.06%, 60: 34.4%, 80: 3.29%, 100: 2.14% |
| daily | schnupper | cruise | casual | 10: 0.36%, 20: 3.81%, 40: 23.09%, 60: 28.71%, 80: 5%, 100: 4.17%, miss: 34.86% |
| daily | schnupper | cruise | strategic | 10: 0.31%, 20: 6%, 40: 28.71%, 60: 38.09%, 80: 6.61%, 100: 6.21%, miss: 14.06% |
| daily | schnupper | cruise | expert | 10: 0.16%, 20: 4.79%, 40: 33.19%, 60: 43.17%, 80: 7.31%, 100: 6.5%, miss: 4.89% |
| daily | tief | dive | random | 10: 15.86%, 15: 1.89%, 30: 50.51%, 60: 21.81%, 85: 8.43%, 100: 1.5% |
| daily | tief | dive | casual | 10: 12.37%, 15: 2.6%, 30: 36.84%, 60: 11.19%, 85: 2.1%, 100: 0.21%, miss: 34.69% |
| daily | tief | dive | strategic | 10: 12.33%, 15: 0.4%, 30: 35.4%, 60: 20.27%, 85: 13.6%, 100: 3.77%, miss: 14.23% |
| daily | tief | dive | expert | 10: 13.7%, 15: 0.27%, 30: 34.63%, 60: 21.16%, 85: 18.07%, 100: 7.49%, miss: 4.69% |
| daily | tief | cruise | random | 10: 1.54%, 20: 8.19%, 40: 22.17%, 60: 50.86%, 80: 1.6%, 100: 15.64% |
| daily | tief | cruise | casual | 10: 0.14%, 20: 2.11%, 40: 11.69%, 60: 36.8%, 80: 2.41%, 100: 12.3%, miss: 34.54% |
| daily | tief | cruise | strategic | 10: 0.24%, 20: 2.76%, 40: 14.77%, 60: 48%, 80: 3.29%, 100: 15.79%, miss: 15.16% |
| daily | tief | cruise | expert | 10: 0.09%, 20: 1.94%, 40: 17%, 60: 54.26%, 80: 3.84%, 100: 17.83%, miss: 5.04% |
| practice | schnupper | dive | random | 10: 1.49%, 15: 2.64%, 30: 27%, 60: 47.34%, 85: 18.79%, 100: 2.74% |
| practice | schnupper | dive | casual | 10: 3.1%, 15: 3.96%, 30: 25.91%, 60: 26.06%, 85: 5.2%, 100: 0.51%, miss: 35.26% |
| practice | schnupper | dive | strategic | 10: 0.19%, 15: 0.57%, 30: 12.46%, 60: 36.11%, 85: 28.3%, 100: 6.86%, miss: 15.51% |
| practice | schnupper | dive | expert | 10: 0.24%, 15: 0.56%, 30: 9.51%, 60: 37.26%, 85: 35.77%, 100: 11.73%, miss: 4.93% |
| practice | schnupper | cruise | random | 10: 2.63%, 20: 19.34%, 40: 46.89%, 60: 27.44%, 80: 2.23%, 100: 1.47% |
| practice | schnupper | cruise | casual | 10: 0.41%, 20: 5.26%, 40: 26.36%, 60: 25.31%, 80: 4.13%, 100: 3.07%, miss: 35.46% |
| practice | schnupper | cruise | strategic | 10: 0.49%, 20: 6.91%, 40: 35.5%, 60: 33.23%, 80: 5.54%, 100: 3.56%, miss: 14.77% |
| practice | schnupper | cruise | expert | 10: 0.14%, 20: 5.24%, 40: 40.87%, 60: 38.6%, 80: 6.57%, 100: 3.79%, miss: 4.79% |
| practice | tief | dive | random | 10: 5.2%, 15: 1.9%, 30: 35.21%, 60: 41.03%, 85: 14.56%, 100: 2.1% |
| practice | tief | dive | casual | 10: 4.57%, 15: 2.8%, 30: 29.06%, 60: 23.33%, 85: 4.31%, 100: 0.27%, miss: 35.66% |
| practice | tief | dive | strategic | 10: 3.57%, 15: 0.41%, 30: 20.64%, 60: 32.49%, 85: 22.46%, 100: 5.26%, miss: 15.17% |
| practice | tief | dive | expert | 10: 4.13%, 15: 0.17%, 30: 17.96%, 60: 34%, 85: 29.34%, 100: 9.43%, miss: 4.97% |
| practice | tief | cruise | random | 10: 2.06%, 20: 13.64%, 40: 41.36%, 60: 35.96%, 80: 1.76%, 100: 5.23% |
| practice | tief | cruise | casual | 10: 0.3%, 20: 3.86%, 40: 23.24%, 60: 28.94%, 80: 3.34%, 100: 4.89%, miss: 35.43% |
| practice | tief | cruise | strategic | 10: 0.27%, 20: 5.14%, 40: 30.09%, 60: 39.71%, 80: 3.9%, 100: 6.29%, miss: 14.6% |
| practice | tief | cruise | expert | 10: 0.14%, 20: 3.93%, 40: 34.81%, 60: 45.24%, 80: 4.36%, 100: 6.7%, miss: 4.81% |
