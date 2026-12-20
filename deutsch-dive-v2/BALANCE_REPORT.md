# DeutschDive balance simulation

Generated: 2026-12-20T21:26:18.730Z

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
| daily | schnupper | dive | random | 367.08 | 300–445 | 0% | 0% | 5768.48 m | 100% |
| daily | schnupper | dive | casual | 188.41 | 100–275 | 0.1% | 0% | 2960.82 m | 97.4% |
| daily | schnupper | dive | strategic | 388.51 | 280–490 | 0% | 0% | 6105.24 m | 100% |
| daily | schnupper | dive | expert | 465.97 | 380–550 | 0% | 0.1% | 7322.39 m | 100% |
| daily | schnupper | cruise | random | 316.4 | 260–380 | 0% | 0% | 5424.03 sm | 100% |
| daily | schnupper | cruise | casual | 247.23 | 140–340 | 0.1% | 0% | 4238.23 sm | 96.4% |
| daily | schnupper | cruise | strategic | 328.23 | 240–402 | 0% | 0% | 5626.79 sm | 99.7% |
| daily | schnupper | cruise | expert | 368.9 | 300–440 | 0% | 0.1% | 6323.97 sm | 100% |
| daily | tief | dive | random | 272.56 | 220–335 | 0% | 0% | 4283.15 m | 100% |
| daily | tief | dive | casual | 150.06 | 85–220 | 0% | 0.2% | 2358.09 m | 96% |
| daily | tief | dive | strategic | 276.02 | 190–360 | 0% | 0% | 4337.45 m | 99.9% |
| daily | tief | dive | expert | 332.76 | 260–400 | 0% | 0% | 5229.07 m | 100% |
| daily | tief | cruise | random | 405.39 | 360–460 | 0% | 0% | 6949.51 sm | 100% |
| daily | tief | cruise | casual | 289.44 | 180–400 | 0% | 0% | 4961.82 sm | 98.3% |
| daily | tief | cruise | strategic | 376.88 | 280–460 | 0% | 0% | 6460.81 sm | 99.9% |
| daily | tief | cruise | expert | 424.45 | 360–480 | 0% | 0% | 7276.34 sm | 100% |
| practice | schnupper | dive | random | 392.7 | 320–465 | 0% | 0% | 6171.06 m | 100% |
| practice | schnupper | dive | casual | 203.63 | 115–295 | 0.1% | 0% | 3199.82 m | 97.4% |
| practice | schnupper | dive | strategic | 396.46 | 290–500 | 0% | 0% | 6230.07 m | 100% |
| practice | schnupper | dive | expert | 477.26 | 390–560 | 0% | 0% | 7499.87 m | 100% |
| practice | schnupper | cruise | random | 297.41 | 240–360 | 0% | 0% | 5098.5 sm | 100% |
| practice | schnupper | cruise | casual | 231.34 | 140–320 | 0% | 0% | 3965.82 sm | 94.4% |
| practice | schnupper | cruise | strategic | 303.6 | 220–380 | 0% | 0% | 5204.59 sm | 100% |
| practice | schnupper | cruise | expert | 347.54 | 280–420 | 0% | 0% | 5957.82 sm | 100% |
| practice | tief | dive | random | 354.7 | 280–425 | 0% | 0% | 5573.86 m | 100% |
| practice | tief | dive | casual | 192.35 | 100–280 | 0% | 0% | 3022.72 m | 97.7% |
| practice | tief | dive | strategic | 353.85 | 245–450 | 0% | 0% | 5560.43 m | 100% |
| practice | tief | dive | expert | 423.5 | 330–515 | 0% | 0% | 6655 m | 100% |
| practice | tief | cruise | random | 332.48 | 270–400 | 0% | 0% | 5699.68 sm | 100% |
| practice | tief | cruise | casual | 244.33 | 140–360 | 0% | 0% | 4188.52 sm | 95.7% |
| practice | tief | cruise | strategic | 323.07 | 240–400 | 0% | 0% | 5538.36 sm | 99.8% |
| practice | tief | cruise | expert | 362.72 | 300–440 | 0% | 0% | 6218.06 sm | 100% |

## Player models

| Profile | Knowledge assumption | Dive weights | Cruise weights |
|---|---:|---|---|
| random | 1 | {"10":1,"15":1,"30":1,"60":1,"85":1,"100":1} | {"10":1,"15":1,"30":1,"60":1,"85":1,"100":1} |
| casual | 0.65 | {"10":12,"15":8,"30":4,"60":2,"85":1,"100":0.5} | {"10":12,"15":8,"30":4,"60":2,"85":1,"100":0.5} |
| strategic | 0.85 | {"10":0.5,"15":1,"30":2,"60":4,"85":8,"100":12} | {"10":12,"15":8,"30":4,"60":2,"85":1,"100":0.5} |
| expert | 0.95 | {"10":0.25,"15":0.5,"30":1,"60":3,"85":8,"100":16} | {"10":16,"15":12,"30":6,"60":3,"85":1,"100":0.25} |

## Category exposure

Rates are the percentage of rounds in which the daily or practice selector chose the category. Full rates and tier distributions are in the JSON report.

- **daily / schnupper / dive / random** — highest: obst 95.4%, tiere 86.1%, lebensmittel 84.6%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / dive / casual** — highest: obst 95.4%, tiere 86.1%, lebensmittel 84.6%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / dive / strategic** — highest: obst 95.4%, tiere 86.1%, lebensmittel 84.6%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / dive / expert** — highest: obst 95.4%, tiere 86.1%, lebensmittel 84.6%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / cruise / random** — highest: obst 95.4%, tiere 86.1%, lebensmittel 84.6%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / cruise / casual** — highest: obst 95.4%, tiere 86.1%, lebensmittel 84.6%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / cruise / strategic** — highest: obst 95.4%, tiere 86.1%, lebensmittel 84.6%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / cruise / expert** — highest: obst 95.4%, tiere 86.1%, lebensmittel 84.6%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / tief / dive / random** — highest: modalverb 99.7%, reflexiv 96.7%, verbpraep 95.1%; lowest: die 5.4%, adjektive 7.3%, umlaut 9.4%
- **daily / tief / dive / casual** — highest: modalverb 99.7%, reflexiv 96.7%, verbpraep 95.1%; lowest: die 5.4%, adjektive 7.3%, umlaut 9.4%
- **daily / tief / dive / strategic** — highest: modalverb 99.7%, reflexiv 96.7%, verbpraep 95.1%; lowest: die 5.4%, adjektive 7.3%, umlaut 9.4%
- **daily / tief / dive / expert** — highest: modalverb 99.7%, reflexiv 96.7%, verbpraep 95.1%; lowest: die 5.4%, adjektive 7.3%, umlaut 9.4%
- **daily / tief / cruise / random** — highest: modalverb 99.7%, reflexiv 96.7%, verbpraep 95.1%; lowest: die 5.4%, adjektive 7.3%, umlaut 9.4%
- **daily / tief / cruise / casual** — highest: modalverb 99.7%, reflexiv 96.7%, verbpraep 95.1%; lowest: die 5.4%, adjektive 7.3%, umlaut 9.4%
- **daily / tief / cruise / strategic** — highest: modalverb 99.7%, reflexiv 96.7%, verbpraep 95.1%; lowest: die 5.4%, adjektive 7.3%, umlaut 9.4%
- **daily / tief / cruise / expert** — highest: modalverb 99.7%, reflexiv 96.7%, verbpraep 95.1%; lowest: die 5.4%, adjektive 7.3%, umlaut 9.4%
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
| daily | schnupper | dive | random | 10: 2.63%, 15: 3.07%, 30: 33.93%, 60: 40.86%, 85: 16.6%, 100: 2.91% |
| daily | schnupper | dive | casual | 10: 4.5%, 15: 4.7%, 30: 29.14%, 60: 21.59%, 85: 4.31%, 100: 0.4%, miss: 35.36% |
| daily | schnupper | dive | strategic | 10: 0.31%, 15: 0.77%, 30: 16.07%, 60: 34.8%, 85: 25.07%, 100: 8.34%, miss: 14.63% |
| daily | schnupper | dive | expert | 10: 0.34%, 15: 0.61%, 30: 11.94%, 60: 34.86%, 85: 34.47%, 100: 12.64%, miss: 5.13% |
| daily | schnupper | cruise | random | 10: 2.94%, 20: 16.56%, 40: 41.47%, 60: 33.39%, 80: 3.34%, 100: 2.3% |
| daily | schnupper | cruise | casual | 10: 0.36%, 20: 4.34%, 40: 22.53%, 60: 28.91%, 80: 4.73%, 100: 4.27%, miss: 34.86% |
| daily | schnupper | cruise | strategic | 10: 0.41%, 20: 5.74%, 40: 29.37%, 60: 38.01%, 80: 6.29%, 100: 6.11%, miss: 14.06% |
| daily | schnupper | cruise | expert | 10: 0.26%, 20: 4.39%, 40: 32.89%, 60: 43.74%, 80: 7.23%, 100: 6.61%, miss: 4.89% |
| daily | tief | dive | random | 10: 15.86%, 15: 1.94%, 30: 50.17%, 60: 21.83%, 85: 8.59%, 100: 1.61% |
| daily | tief | dive | casual | 10: 12.39%, 15: 2.66%, 30: 36.74%, 60: 11%, 85: 2.34%, 100: 0.19%, miss: 34.69% |
| daily | tief | dive | strategic | 10: 12.31%, 15: 0.46%, 30: 35.57%, 60: 19.89%, 85: 13.43%, 100: 4.11%, miss: 14.23% |
| daily | tief | dive | expert | 10: 13.7%, 15: 0.3%, 30: 34.59%, 60: 20.44%, 85: 18.7%, 100: 7.59%, miss: 4.69% |
| daily | tief | cruise | random | 10: 1.5%, 20: 8.64%, 40: 22.29%, 60: 50.33%, 80: 1.6%, 100: 15.64% |
| daily | tief | cruise | casual | 10: 0.23%, 20: 2.23%, 40: 11.43%, 60: 37.01%, 80: 2.29%, 100: 12.27%, miss: 34.54% |
| daily | tief | cruise | strategic | 10: 0.17%, 20: 2.8%, 40: 14.69%, 60: 47.76%, 80: 3.47%, 100: 15.96%, miss: 15.16% |
| daily | tief | cruise | expert | 10: 0.1%, 20: 1.93%, 40: 17.1%, 60: 54.14%, 80: 3.86%, 100: 17.83%, miss: 5.04% |
| practice | schnupper | dive | random | 10: 1.51%, 15: 2.46%, 30: 26.73%, 60: 47.17%, 85: 19.13%, 100: 3% |
| practice | schnupper | dive | casual | 10: 2.99%, 15: 4%, 30: 26.3%, 60: 26%, 85: 5.04%, 100: 0.41%, miss: 35.26% |
| practice | schnupper | dive | strategic | 10: 0.2%, 15: 0.54%, 30: 12.89%, 60: 34.83%, 85: 28.37%, 100: 7.66%, miss: 15.51% |
| practice | schnupper | dive | expert | 10: 0.24%, 15: 0.4%, 30: 9.11%, 60: 35.96%, 85: 37.13%, 100: 12.23%, miss: 4.93% |
| practice | schnupper | cruise | random | 10: 3.13%, 20: 19.16%, 40: 46.7%, 60: 27.2%, 80: 2.36%, 100: 1.46% |
| practice | schnupper | cruise | casual | 10: 0.43%, 20: 5.49%, 40: 26.6%, 60: 24.99%, 80: 3.83%, 100: 3.21%, miss: 35.46% |
| practice | schnupper | cruise | strategic | 10: 0.57%, 20: 7.56%, 40: 35.1%, 60: 32.77%, 80: 5.64%, 100: 3.59%, miss: 14.77% |
| practice | schnupper | cruise | expert | 10: 0.11%, 20: 5.34%, 40: 41.01%, 60: 38.11%, 80: 6.67%, 100: 3.96%, miss: 4.79% |
| practice | tief | dive | random | 10: 5.17%, 15: 1.76%, 30: 35.16%, 60: 40.96%, 85: 14.59%, 100: 2.37% |
| practice | tief | dive | casual | 10: 4.7%, 15: 2.74%, 30: 29.19%, 60: 23.1%, 85: 4.21%, 100: 0.4%, miss: 35.66% |
| practice | tief | dive | strategic | 10: 3.56%, 15: 0.49%, 30: 20.21%, 60: 32.83%, 85: 22.56%, 100: 5.19%, miss: 15.17% |
| practice | tief | dive | expert | 10: 4.13%, 15: 0.2%, 30: 18.27%, 60: 33.76%, 85: 29%, 100: 9.67%, miss: 4.97% |
| practice | tief | cruise | random | 10: 2.2%, 20: 14.43%, 40: 40.61%, 60: 35.63%, 80: 1.8%, 100: 5.33% |
| practice | tief | cruise | casual | 10: 0.27%, 20: 4.49%, 40: 22.24%, 60: 29.74%, 80: 2.96%, 100: 4.87%, miss: 35.43% |
| practice | tief | cruise | strategic | 10: 0.41%, 20: 5.3%, 40: 30.14%, 60: 39.4%, 80: 3.94%, 100: 6.2%, miss: 14.6% |
| practice | tief | cruise | expert | 10: 0.11%, 20: 4.2%, 40: 34.93%, 60: 45.26%, 80: 4.23%, 100: 6.46%, miss: 4.81% |
