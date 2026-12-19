# DeutschDive balance simulation

Generated: 2026-12-19T23:03:48.512Z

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
| daily | schnupper | dive | random | 364.36 | 295–440 | 0% | 0% | 5725.66 m | 100% |
| daily | schnupper | dive | casual | 187.49 | 100–270 | 0.1% | 0.1% | 2946.26 m | 97.3% |
| daily | schnupper | dive | strategic | 386.4 | 275–490.5 | 0% | 0% | 6072.07 m | 100% |
| daily | schnupper | dive | expert | 460.18 | 375–550 | 0% | 0.1% | 7231.39 m | 100% |
| daily | schnupper | cruise | random | 319 | 260–380 | 0% | 0% | 5468.6 sm | 100% |
| daily | schnupper | cruise | casual | 248.96 | 140–340 | 0.1% | 0% | 4267.89 sm | 96% |
| daily | schnupper | cruise | strategic | 329.43 | 240–420 | 0% | 0% | 5647.36 sm | 99.7% |
| daily | schnupper | cruise | expert | 368.44 | 300–440 | 0% | 0% | 6316.1 sm | 100% |
| daily | tief | dive | random | 271.62 | 220–330 | 0% | 0% | 4268.25 m | 100% |
| daily | tief | dive | casual | 149.21 | 85–220 | 0% | 0.1% | 2344.64 m | 95.8% |
| daily | tief | dive | strategic | 276.16 | 190–360 | 0% | 0% | 4339.66 m | 99.9% |
| daily | tief | dive | expert | 330.73 | 250–400 | 0% | 0% | 5197.18 m | 100% |
| daily | tief | cruise | random | 406.87 | 360–460 | 0% | 0% | 6974.9 sm | 100% |
| daily | tief | cruise | casual | 290.53 | 180–400 | 0% | 0% | 4980.51 sm | 98.1% |
| daily | tief | cruise | strategic | 376.58 | 280–460 | 0% | 0.1% | 6455.65 sm | 100% |
| daily | tief | cruise | expert | 424.5 | 360–480 | 0% | 0% | 7277.19 sm | 100% |
| practice | schnupper | dive | random | 389.34 | 315–460 | 0% | 0% | 6118.21 m | 100% |
| practice | schnupper | dive | casual | 204.38 | 120–295.5 | 0.1% | 0% | 3211.63 m | 97.1% |
| practice | schnupper | dive | strategic | 392.44 | 290–495 | 0% | 0% | 6167.01 m | 100% |
| practice | schnupper | dive | expert | 471.88 | 390–550 | 0% | 0% | 7415.25 m | 100% |
| practice | schnupper | cruise | random | 299.83 | 240–360 | 0% | 0% | 5139.99 sm | 100% |
| practice | schnupper | cruise | casual | 234.7 | 140–340 | 0% | 0% | 4023.42 sm | 94.7% |
| practice | schnupper | cruise | strategic | 304.25 | 220–380 | 0% | 0% | 5215.71 sm | 99.9% |
| practice | schnupper | cruise | expert | 348.81 | 280–420 | 0% | 0% | 5979.61 sm | 100% |
| practice | tief | dive | random | 350.69 | 280–425 | 0% | 0% | 5510.84 m | 100% |
| practice | tief | dive | casual | 192.14 | 100–285 | 0% | 0% | 3019.34 m | 97.3% |
| practice | tief | dive | strategic | 350.83 | 245–450 | 0% | 0% | 5513.12 m | 100% |
| practice | tief | dive | expert | 422.44 | 330–510 | 0% | 0% | 6638.43 m | 100% |
| practice | tief | cruise | random | 333.87 | 280–400 | 0% | 0% | 5723.5 sm | 100% |
| practice | tief | cruise | casual | 245.44 | 140–360 | 0% | 0% | 4207.55 sm | 95.5% |
| practice | tief | cruise | strategic | 325 | 240–400 | 0% | 0% | 5571.44 sm | 99.7% |
| practice | tief | cruise | expert | 366.05 | 300–440 | 0% | 0% | 6275.14 sm | 100% |

## Player models

| Profile | Knowledge assumption | Dive weights | Cruise weights |
|---|---:|---|---|
| random | 1 | {"10":1,"15":1,"30":1,"60":1,"85":1,"100":1} | {"10":1,"15":1,"30":1,"60":1,"85":1,"100":1} |
| casual | 0.65 | {"10":12,"15":8,"30":4,"60":2,"85":1,"100":0.5} | {"10":12,"15":8,"30":4,"60":2,"85":1,"100":0.5} |
| strategic | 0.85 | {"10":0.5,"15":1,"30":2,"60":4,"85":8,"100":12} | {"10":12,"15":8,"30":4,"60":2,"85":1,"100":0.5} |
| expert | 0.95 | {"10":0.25,"15":0.5,"30":1,"60":3,"85":8,"100":16} | {"10":16,"15":12,"30":6,"60":3,"85":1,"100":0.25} |

## Category exposure

Rates are the percentage of rounds in which the daily or practice selector chose the category. Full rates and tier distributions are in the JSON report.

- **daily / schnupper / dive / random** — highest: obst 95.2%, tiere 85.6%, lebensmittel 84.6%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / dive / casual** — highest: obst 95.2%, tiere 85.6%, lebensmittel 84.6%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / dive / strategic** — highest: obst 95.2%, tiere 85.6%, lebensmittel 84.6%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / dive / expert** — highest: obst 95.2%, tiere 85.6%, lebensmittel 84.6%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / cruise / random** — highest: obst 95.2%, tiere 85.6%, lebensmittel 84.6%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / cruise / casual** — highest: obst 95.2%, tiere 85.6%, lebensmittel 84.6%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / cruise / strategic** — highest: obst 95.2%, tiere 85.6%, lebensmittel 84.6%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / schnupper / cruise / expert** — highest: obst 95.2%, tiere 85.6%, lebensmittel 84.6%; lowest: verbpraep 0%, trennbar 0%, steigerung 0%
- **daily / tief / dive / random** — highest: modalverb 99.7%, reflexiv 96.3%, verbpraep 94.9%; lowest: die 5.2%, adjektive 7.4%, umlaut 9.3%
- **daily / tief / dive / casual** — highest: modalverb 99.7%, reflexiv 96.3%, verbpraep 94.9%; lowest: die 5.2%, adjektive 7.4%, umlaut 9.3%
- **daily / tief / dive / strategic** — highest: modalverb 99.7%, reflexiv 96.3%, verbpraep 94.9%; lowest: die 5.2%, adjektive 7.4%, umlaut 9.3%
- **daily / tief / dive / expert** — highest: modalverb 99.7%, reflexiv 96.3%, verbpraep 94.9%; lowest: die 5.2%, adjektive 7.4%, umlaut 9.3%
- **daily / tief / cruise / random** — highest: modalverb 99.7%, reflexiv 96.3%, verbpraep 94.9%; lowest: die 5.2%, adjektive 7.4%, umlaut 9.3%
- **daily / tief / cruise / casual** — highest: modalverb 99.7%, reflexiv 96.3%, verbpraep 94.9%; lowest: die 5.2%, adjektive 7.4%, umlaut 9.3%
- **daily / tief / cruise / strategic** — highest: modalverb 99.7%, reflexiv 96.3%, verbpraep 94.9%; lowest: die 5.2%, adjektive 7.4%, umlaut 9.3%
- **daily / tief / cruise / expert** — highest: modalverb 99.7%, reflexiv 96.3%, verbpraep 94.9%; lowest: die 5.2%, adjektive 7.4%, umlaut 9.3%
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
| daily | schnupper | dive | random | 10: 2.74%, 15: 3.04%, 30: 34.63%, 60: 40.5%, 85: 16.36%, 100: 2.73% |
| daily | schnupper | dive | casual | 10: 4.36%, 15: 4.97%, 30: 29.63%, 60: 20.76%, 85: 4.46%, 100: 0.47%, miss: 35.36% |
| daily | schnupper | dive | strategic | 10: 0.26%, 15: 0.91%, 30: 16.31%, 60: 34.9%, 85: 25.21%, 100: 7.77%, miss: 14.63% |
| daily | schnupper | dive | expert | 10: 0.33%, 15: 0.76%, 30: 12.44%, 60: 36.44%, 85: 32.7%, 100: 12.2%, miss: 5.13% |
| daily | schnupper | cruise | random | 10: 2.8%, 20: 15.71%, 40: 41.37%, 60: 34.64%, 80: 3.29%, 100: 2.19% |
| daily | schnupper | cruise | casual | 10: 0.29%, 20: 3.89%, 40: 22.71%, 60: 28.93%, 80: 5.06%, 100: 4.27%, miss: 34.86% |
| daily | schnupper | cruise | strategic | 10: 0.33%, 20: 6.04%, 40: 28.8%, 60: 37.91%, 80: 6.53%, 100: 6.33%, miss: 14.06% |
| daily | schnupper | cruise | expert | 10: 0.17%, 20: 4.59%, 40: 33.19%, 60: 43.09%, 80: 7.56%, 100: 6.53%, miss: 4.89% |
| daily | tief | dive | random | 10: 15.84%, 15: 1.87%, 30: 50.31%, 60: 22.21%, 85: 8.29%, 100: 1.47% |
| daily | tief | dive | casual | 10: 12.37%, 15: 2.53%, 30: 37.13%, 60: 11.04%, 85: 2.06%, 100: 0.19%, miss: 34.69% |
| daily | tief | dive | strategic | 10: 12.31%, 15: 0.37%, 30: 35.49%, 60: 20.07%, 85: 13.69%, 100: 3.84%, miss: 14.23% |
| daily | tief | dive | expert | 10: 13.7%, 15: 0.29%, 30: 34.83%, 60: 21.01%, 85: 18.06%, 100: 7.43%, miss: 4.69% |
| daily | tief | cruise | random | 10: 1.47%, 20: 8.17%, 40: 22.21%, 60: 50.91%, 80: 1.6%, 100: 15.63% |
| daily | tief | cruise | casual | 10: 0.16%, 20: 2.1%, 40: 11.36%, 60: 37.1%, 80: 2.39%, 100: 12.36%, miss: 34.54% |
| daily | tief | cruise | strategic | 10: 0.26%, 20: 2.56%, 40: 14.9%, 60: 47.94%, 80: 3.26%, 100: 15.93%, miss: 15.16% |
| daily | tief | cruise | expert | 10: 0.09%, 20: 1.94%, 40: 17.1%, 60: 54.14%, 80: 3.83%, 100: 17.86%, miss: 5.04% |
| practice | schnupper | dive | random | 10: 1.56%, 15: 2.74%, 30: 27.09%, 60: 47.29%, 85: 18.49%, 100: 2.84% |
| practice | schnupper | dive | casual | 10: 3.26%, 15: 3.9%, 30: 25.67%, 60: 26.43%, 85: 5.06%, 100: 0.43%, miss: 35.26% |
| practice | schnupper | dive | strategic | 10: 0.2%, 15: 0.7%, 30: 12.63%, 60: 36.79%, 85: 27.29%, 100: 6.89%, miss: 15.51% |
| practice | schnupper | dive | expert | 10: 0.26%, 15: 0.59%, 30: 9.33%, 60: 37.57%, 85: 35.81%, 100: 11.51%, miss: 4.93% |
| practice | schnupper | cruise | random | 10: 2.7%, 20: 18.49%, 40: 47.41%, 60: 27.59%, 80: 2.33%, 100: 1.49% |
| practice | schnupper | cruise | casual | 10: 0.34%, 20: 4.93%, 40: 26.27%, 60: 25.34%, 80: 4.31%, 100: 3.34%, miss: 35.46% |
| practice | schnupper | cruise | strategic | 10: 0.47%, 20: 7.44%, 40: 35.29%, 60: 32.77%, 80: 5.53%, 100: 3.73%, miss: 14.77% |
| practice | schnupper | cruise | expert | 10: 0.13%, 20: 5.06%, 40: 40.93%, 60: 38.27%, 80: 6.79%, 100: 4.04%, miss: 4.79% |
| practice | tief | dive | random | 10: 5.23%, 15: 1.9%, 30: 35.74%, 60: 41.16%, 85: 13.99%, 100: 1.99% |
| practice | tief | dive | casual | 10: 4.69%, 15: 2.81%, 30: 29.1%, 60: 23.19%, 85: 4.27%, 100: 0.29%, miss: 35.66% |
| practice | tief | dive | strategic | 10: 3.57%, 15: 0.49%, 30: 20.86%, 60: 33.01%, 85: 21.84%, 100: 5.06%, miss: 15.17% |
| practice | tief | dive | expert | 10: 4.13%, 15: 0.2%, 30: 18.2%, 60: 34.2%, 85: 29.16%, 100: 9.14%, miss: 4.97% |
| practice | tief | cruise | random | 10: 2.19%, 20: 13.51%, 40: 41.26%, 60: 36.04%, 80: 1.77%, 100: 5.23% |
| practice | tief | cruise | casual | 10: 0.23%, 20: 3.8%, 40: 23.21%, 60: 29.21%, 80: 3.24%, 100: 4.87%, miss: 35.43% |
| practice | tief | cruise | strategic | 10: 0.29%, 20: 4.87%, 40: 30.11%, 60: 39.87%, 80: 4%, 100: 6.26%, miss: 14.6% |
| practice | tief | cruise | expert | 10: 0.13%, 20: 3.59%, 40: 34.5%, 60: 45.9%, 80: 4.24%, 100: 6.83%, miss: 4.81% |
