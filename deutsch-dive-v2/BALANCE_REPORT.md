# DeutschDive balance simulation

Generated: 2026-12-20T14:41:08.448Z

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
| daily | schnupper | dive | random | 364.87 | 295–435 | 0% | 0% | 5733.61 m | 100% |
| daily | schnupper | dive | casual | 187.62 | 100–270 | 0.1% | 0.1% | 2948.24 m | 97.4% |
| daily | schnupper | dive | strategic | 385.69 | 270–490.5 | 0% | 0.1% | 6060.76 m | 100% |
| daily | schnupper | dive | expert | 460.74 | 365–550 | 0% | 0.1% | 7240.2 m | 100% |
| daily | schnupper | cruise | random | 317.82 | 260–380 | 0% | 0% | 5448.37 sm | 100% |
| daily | schnupper | cruise | casual | 247.89 | 140–340 | 0.1% | 0% | 4249.54 sm | 96.1% |
| daily | schnupper | cruise | strategic | 329.2 | 240–420 | 0% | 0% | 5643.42 sm | 99.7% |
| daily | schnupper | cruise | expert | 367.54 | 300–440 | 0% | 0% | 6300.67 sm | 100% |
| daily | tief | dive | random | 271.34 | 220–330 | 0% | 0% | 4263.92 m | 100% |
| daily | tief | dive | casual | 149.6 | 85–220 | 0% | 0% | 2350.85 m | 95.7% |
| daily | tief | dive | strategic | 276.04 | 190–360 | 0% | 0% | 4337.77 m | 99.9% |
| daily | tief | dive | expert | 331.5 | 250–400 | 0% | 0% | 5209.36 m | 100% |
| daily | tief | cruise | random | 406.99 | 360–460 | 0% | 0% | 6976.95 sm | 100% |
| daily | tief | cruise | casual | 290.12 | 180–400 | 0% | 0% | 4973.48 sm | 98.1% |
| daily | tief | cruise | strategic | 376.17 | 280–460 | 0% | 0.1% | 6448.63 sm | 100% |
| daily | tief | cruise | expert | 424.73 | 360–480 | 0% | 0% | 7281.12 sm | 100% |
| practice | schnupper | dive | random | 390.88 | 325–465 | 0% | 0% | 6142.34 m | 100% |
| practice | schnupper | dive | casual | 203.82 | 105–300 | 0.1% | 0% | 3202.98 m | 97.5% |
| practice | schnupper | dive | strategic | 393.53 | 290–495 | 0% | 0% | 6184.04 m | 100% |
| practice | schnupper | dive | expert | 472.55 | 385–550 | 0% | 0% | 7425.7 m | 100% |
| practice | schnupper | cruise | random | 298.28 | 240–360 | 0% | 0% | 5113.4 sm | 100% |
| practice | schnupper | cruise | casual | 232.18 | 140–340 | 0% | 0% | 3980.22 sm | 93.9% |
| practice | schnupper | cruise | strategic | 303.99 | 220–380 | 0% | 0% | 5211.26 sm | 99.9% |
| practice | schnupper | cruise | expert | 347.47 | 280–420 | 0% | 0% | 5956.63 sm | 100% |
| practice | tief | dive | random | 352.58 | 280–425 | 0% | 0% | 5540.62 m | 100% |
| practice | tief | dive | casual | 192.36 | 100–290 | 0% | 0% | 3022.8 m | 97.3% |
| practice | tief | dive | strategic | 352.14 | 245–455 | 0% | 0% | 5533.7 m | 100% |
| practice | tief | dive | expert | 423.81 | 330–510.5 | 0% | 0% | 6659.79 m | 100% |
| practice | tief | cruise | random | 333.99 | 280–400 | 0% | 0% | 5725.56 sm | 100% |
| practice | tief | cruise | casual | 244.72 | 140–342 | 0% | 0% | 4195.2 sm | 95.6% |
| practice | tief | cruise | strategic | 324.21 | 240–400 | 0% | 0% | 5557.9 sm | 99.7% |
| practice | tief | cruise | expert | 364.79 | 300–440 | 0% | 0% | 6253.54 sm | 100% |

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
| daily | schnupper | dive | random | 10: 2.7%, 15: 2.96%, 30: 34.69%, 60: 40.47%, 85: 16.43%, 100: 2.76% |
| daily | schnupper | dive | casual | 10: 4.43%, 15: 4.97%, 30: 29.3%, 60: 21.19%, 85: 4.3%, 100: 0.46%, miss: 35.36% |
| daily | schnupper | dive | strategic | 10: 0.26%, 15: 0.87%, 30: 16.46%, 60: 35.06%, 85: 25.06%, 100: 7.67%, miss: 14.63% |
| daily | schnupper | dive | expert | 10: 0.34%, 15: 0.7%, 30: 12.37%, 60: 36.37%, 85: 32.93%, 100: 12.16%, miss: 5.13% |
| daily | schnupper | cruise | random | 10: 2.8%, 20: 16.24%, 40: 41.03%, 60: 34.54%, 80: 3.24%, 100: 2.14% |
| daily | schnupper | cruise | casual | 10: 0.3%, 20: 3.99%, 40: 23%, 60: 28.67%, 80: 5.01%, 100: 4.17%, miss: 34.86% |
| daily | schnupper | cruise | strategic | 10: 0.34%, 20: 6.09%, 40: 28.67%, 60: 38.06%, 80: 6.56%, 100: 6.23%, miss: 14.06% |
| daily | schnupper | cruise | expert | 10: 0.2%, 20: 4.67%, 40: 33.37%, 60: 42.99%, 80: 7.37%, 100: 6.51%, miss: 4.89% |
| daily | tief | dive | random | 10: 15.83%, 15: 1.86%, 30: 50.46%, 60: 22.16%, 85: 8.2%, 100: 1.5% |
| daily | tief | dive | casual | 10: 12.36%, 15: 2.56%, 30: 36.91%, 60: 11.24%, 85: 2.07%, 100: 0.17%, miss: 34.69% |
| daily | tief | dive | strategic | 10: 12.33%, 15: 0.41%, 30: 35.43%, 60: 20.13%, 85: 13.59%, 100: 3.89%, miss: 14.23% |
| daily | tief | dive | expert | 10: 13.7%, 15: 0.27%, 30: 34.7%, 60: 20.97%, 85: 18.11%, 100: 7.56%, miss: 4.69% |
| daily | tief | cruise | random | 10: 1.53%, 20: 7.94%, 40: 22.43%, 60: 50.89%, 80: 1.59%, 100: 15.63% |
| daily | tief | cruise | casual | 10: 0.14%, 20: 2.09%, 40: 11.63%, 60: 36.89%, 80: 2.41%, 100: 12.3%, miss: 34.54% |
| daily | tief | cruise | strategic | 10: 0.27%, 20: 2.64%, 40: 14.71%, 60: 48.16%, 80: 3.27%, 100: 15.79%, miss: 15.16% |
| daily | tief | cruise | expert | 10: 0.07%, 20: 1.91%, 40: 17%, 60: 54.29%, 80: 3.86%, 100: 17.83%, miss: 5.04% |
| practice | schnupper | dive | random | 10: 1.56%, 15: 2.6%, 30: 26.81%, 60: 47.37%, 85: 18.87%, 100: 2.79% |
| practice | schnupper | dive | casual | 10: 3.11%, 15: 4%, 30: 26%, 60: 26.19%, 85: 4.99%, 100: 0.46%, miss: 35.26% |
| practice | schnupper | dive | strategic | 10: 0.21%, 15: 0.73%, 30: 12.46%, 60: 36.39%, 85: 27.87%, 100: 6.83%, miss: 15.51% |
| practice | schnupper | dive | expert | 10: 0.24%, 15: 0.59%, 30: 9.44%, 60: 37%, 85: 36.26%, 100: 11.54%, miss: 4.93% |
| practice | schnupper | cruise | random | 10: 2.71%, 20: 19.17%, 40: 47.09%, 60: 27.21%, 80: 2.36%, 100: 1.46% |
| practice | schnupper | cruise | casual | 10: 0.46%, 20: 5.21%, 40: 26.47%, 60: 25.19%, 80: 4.17%, 100: 3.04%, miss: 35.46% |
| practice | schnupper | cruise | strategic | 10: 0.47%, 20: 7.34%, 40: 35.37%, 60: 32.94%, 80: 5.51%, 100: 3.59%, miss: 14.77% |
| practice | schnupper | cruise | expert | 10: 0.13%, 20: 5.1%, 40: 41.09%, 60: 38.59%, 80: 6.47%, 100: 3.84%, miss: 4.79% |
| practice | tief | dive | random | 10: 5.24%, 15: 1.83%, 30: 35.3%, 60: 41.26%, 85: 14.3%, 100: 2.07% |
| practice | tief | dive | casual | 10: 4.57%, 15: 2.87%, 30: 29.03%, 60: 23.4%, 85: 4.19%, 100: 0.29%, miss: 35.66% |
| practice | tief | dive | strategic | 10: 3.57%, 15: 0.5%, 30: 20.7%, 60: 32.7%, 85: 22.09%, 100: 5.27%, miss: 15.17% |
| practice | tief | dive | expert | 10: 4.13%, 15: 0.16%, 30: 18.03%, 60: 34.1%, 85: 29.17%, 100: 9.44%, miss: 4.97% |
| practice | tief | cruise | random | 10: 2.13%, 20: 13.34%, 40: 41.56%, 60: 36.06%, 80: 1.7%, 100: 5.21% |
| practice | tief | cruise | casual | 10: 0.26%, 20: 4.04%, 40: 23.26%, 60: 28.83%, 80: 3.3%, 100: 4.89%, miss: 35.43% |
| practice | tief | cruise | strategic | 10: 0.27%, 20: 5.2%, 40: 29.94%, 60: 39.86%, 80: 3.86%, 100: 6.27%, miss: 14.6% |
| practice | tief | cruise | expert | 10: 0.16%, 20: 3.9%, 40: 34.61%, 60: 45.34%, 80: 4.53%, 100: 6.64%, miss: 4.81% |
