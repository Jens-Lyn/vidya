# DeutschDive balance simulation

Generated: 2026-12-20T20:18:49.141Z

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
| daily | schnupper | dive | random | 364.74 | 295–440 | 0% | 0% | 5731.64 m | 100% |
| daily | schnupper | dive | casual | 187.39 | 100–275 | 0.1% | 0% | 2944.69 m | 97.2% |
| daily | schnupper | dive | strategic | 386.63 | 275–495 | 0% | 0% | 6075.69 m | 100% |
| daily | schnupper | dive | expert | 461.56 | 375–550 | 0% | 0.1% | 7253 m | 100% |
| daily | schnupper | cruise | random | 317.65 | 260–380 | 0% | 0% | 5445.46 sm | 100% |
| daily | schnupper | cruise | casual | 247.68 | 140–340 | 0.1% | 0% | 4245.94 sm | 96.2% |
| daily | schnupper | cruise | strategic | 329.56 | 240–420 | 0% | 0% | 5649.6 sm | 99.7% |
| daily | schnupper | cruise | expert | 367.49 | 300–440 | 0% | 0% | 6299.81 sm | 100% |
| daily | tief | dive | random | 271.51 | 220–330 | 0% | 0% | 4266.59 m | 100% |
| daily | tief | dive | casual | 149.69 | 85–220 | 0% | 0% | 2352.18 m | 95.7% |
| daily | tief | dive | strategic | 275.95 | 190–355.5 | 0% | 0% | 4336.41 m | 99.9% |
| daily | tief | dive | expert | 331.54 | 250–400 | 0% | 0% | 5209.83 m | 100% |
| daily | tief | cruise | random | 406.63 | 360–460 | 0% | 0% | 6970.78 sm | 100% |
| daily | tief | cruise | casual | 289.92 | 180–400 | 0% | 0% | 4970.05 sm | 98.1% |
| daily | tief | cruise | strategic | 375.85 | 280–460 | 0% | 0.1% | 6443.14 sm | 100% |
| daily | tief | cruise | expert | 424.62 | 360–480 | 0% | 0% | 7279.24 sm | 100% |
| practice | schnupper | dive | random | 390.6 | 320–465 | 0% | 0% | 6137.94 m | 100% |
| practice | schnupper | dive | casual | 204.4 | 115–295 | 0.1% | 0% | 3211.93 m | 97.5% |
| practice | schnupper | dive | strategic | 394.95 | 290–495 | 0% | 0% | 6206.36 m | 100% |
| practice | schnupper | dive | expert | 473 | 385–555.5 | 0% | 0% | 7432.86 m | 100% |
| practice | schnupper | cruise | random | 298.14 | 240–360 | 0% | 0% | 5111 sm | 100% |
| practice | schnupper | cruise | casual | 232.34 | 140–340 | 0% | 0% | 3982.96 sm | 94.2% |
| practice | schnupper | cruise | strategic | 304.58 | 220–380 | 0% | 0% | 5221.38 sm | 99.9% |
| practice | schnupper | cruise | expert | 347.4 | 280–420 | 0% | 0% | 5955.42 sm | 100% |
| practice | tief | dive | random | 352.74 | 280–425 | 0% | 0% | 5543.06 m | 100% |
| practice | tief | dive | casual | 192.51 | 100–285 | 0% | 0% | 3025.15 m | 97.4% |
| practice | tief | dive | strategic | 353.31 | 245–455 | 0% | 0% | 5551.93 m | 100% |
| practice | tief | dive | expert | 424.2 | 330–515.5 | 0% | 0% | 6666.09 m | 100% |
| practice | tief | cruise | random | 333.71 | 280–400 | 0% | 0% | 5720.77 sm | 100% |
| practice | tief | cruise | casual | 244.97 | 140–360 | 0% | 0% | 4199.48 sm | 95.6% |
| practice | tief | cruise | strategic | 324.56 | 240–400 | 0% | 0% | 5563.89 sm | 99.7% |
| practice | tief | cruise | expert | 364.37 | 300–440 | 0% | 0% | 6246.33 sm | 100% |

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
| daily | schnupper | dive | random | 10: 2.67%, 15: 3.07%, 30: 34.56%, 60: 40.6%, 85: 16.33%, 100: 2.77% |
| daily | schnupper | dive | casual | 10: 4.43%, 15: 4.93%, 30: 29.53%, 60: 20.91%, 85: 4.41%, 100: 0.43%, miss: 35.36% |
| daily | schnupper | dive | strategic | 10: 0.26%, 15: 0.8%, 30: 16.37%, 60: 35.01%, 85: 25.07%, 100: 7.86%, miss: 14.63% |
| daily | schnupper | dive | expert | 10: 0.33%, 15: 0.7%, 30: 12.26%, 60: 36.2%, 85: 33.23%, 100: 12.16%, miss: 5.13% |
| daily | schnupper | cruise | random | 10: 2.84%, 20: 16.29%, 40: 41.03%, 60: 34.39%, 80: 3.31%, 100: 2.14% |
| daily | schnupper | cruise | casual | 10: 0.37%, 20: 3.9%, 40: 23.11%, 60: 28.6%, 80: 4.99%, 100: 4.17%, miss: 34.86% |
| daily | schnupper | cruise | strategic | 10: 0.31%, 20: 6.03%, 40: 28.63%, 60: 38.14%, 80: 6.61%, 100: 6.21%, miss: 14.06% |
| daily | schnupper | cruise | expert | 10: 0.16%, 20: 4.77%, 40: 33.21%, 60: 43.17%, 80: 7.3%, 100: 6.5%, miss: 4.89% |
| daily | tief | dive | random | 10: 15.86%, 15: 1.89%, 30: 50.51%, 60: 21.79%, 85: 8.43%, 100: 1.53% |
| daily | tief | dive | casual | 10: 12.37%, 15: 2.59%, 30: 36.83%, 60: 11.29%, 85: 2.03%, 100: 0.21%, miss: 34.69% |
| daily | tief | dive | strategic | 10: 12.33%, 15: 0.4%, 30: 35.4%, 60: 20.23%, 85: 13.61%, 100: 3.8%, miss: 14.23% |
| daily | tief | dive | expert | 10: 13.7%, 15: 0.27%, 30: 34.64%, 60: 21.07%, 85: 18.09%, 100: 7.54%, miss: 4.69% |
| daily | tief | cruise | random | 10: 1.53%, 20: 8.23%, 40: 22.19%, 60: 50.79%, 80: 1.63%, 100: 15.64% |
| daily | tief | cruise | casual | 10: 0.14%, 20: 2.13%, 40: 11.69%, 60: 36.79%, 80: 2.41%, 100: 12.3%, miss: 34.54% |
| daily | tief | cruise | strategic | 10: 0.24%, 20: 2.79%, 40: 14.73%, 60: 48.03%, 80: 3.27%, 100: 15.79%, miss: 15.16% |
| daily | tief | cruise | expert | 10: 0.09%, 20: 1.93%, 40: 17%, 60: 54.27%, 80: 3.84%, 100: 17.83%, miss: 5.04% |
| practice | schnupper | dive | random | 10: 1.49%, 15: 2.63%, 30: 26.91%, 60: 47.43%, 85: 18.79%, 100: 2.76% |
| practice | schnupper | dive | casual | 10: 3.13%, 15: 3.94%, 30: 25.94%, 60: 26.13%, 85: 5.1%, 100: 0.5%, miss: 35.26% |
| practice | schnupper | dive | strategic | 10: 0.19%, 15: 0.59%, 30: 12.41%, 60: 36.13%, 85: 28.39%, 100: 6.79%, miss: 15.51% |
| practice | schnupper | dive | expert | 10: 0.24%, 15: 0.54%, 30: 9.41%, 60: 37.04%, 85: 36.09%, 100: 11.74%, miss: 4.93% |
| practice | schnupper | cruise | random | 10: 2.63%, 20: 19.39%, 40: 46.91%, 60: 27.33%, 80: 2.27%, 100: 1.47% |
| practice | schnupper | cruise | casual | 10: 0.46%, 20: 5.31%, 40: 26.21%, 60: 25.3%, 80: 4.2%, 100: 3.06%, miss: 35.46% |
| practice | schnupper | cruise | strategic | 10: 0.51%, 20: 6.96%, 40: 35.6%, 60: 33.04%, 80: 5.56%, 100: 3.56%, miss: 14.77% |
| practice | schnupper | cruise | expert | 10: 0.14%, 20: 5.23%, 40: 40.89%, 60: 38.56%, 80: 6.6%, 100: 3.8%, miss: 4.79% |
| practice | tief | dive | random | 10: 5.2%, 15: 1.86%, 30: 35.37%, 60: 41.09%, 85: 14.37%, 100: 2.11% |
| practice | tief | dive | casual | 10: 4.57%, 15: 2.8%, 30: 29.13%, 60: 23.29%, 85: 4.29%, 100: 0.27%, miss: 35.66% |
| practice | tief | dive | strategic | 10: 3.57%, 15: 0.41%, 30: 20.56%, 60: 32.6%, 85: 22.4%, 100: 5.29%, miss: 15.17% |
| practice | tief | dive | expert | 10: 4.13%, 15: 0.17%, 30: 18%, 60: 33.93%, 85: 29.3%, 100: 9.5%, miss: 4.97% |
| practice | tief | cruise | random | 10: 2.04%, 20: 13.7%, 40: 41.37%, 60: 35.87%, 80: 1.79%, 100: 5.23% |
| practice | tief | cruise | casual | 10: 0.3%, 20: 3.91%, 40: 23.23%, 60: 28.94%, 80: 3.3%, 100: 4.89%, miss: 35.43% |
| practice | tief | cruise | strategic | 10: 0.26%, 20: 5.09%, 40: 30.04%, 60: 39.81%, 80: 3.91%, 100: 6.29%, miss: 14.6% |
| practice | tief | cruise | expert | 10: 0.16%, 20: 4.04%, 40: 34.56%, 60: 45.37%, 80: 4.37%, 100: 6.69%, miss: 4.81% |
