# PHASE · После сета

[Играть в браузере](https://djrozzo-glitch.github.io/afterparty/)

06:47. Ты выходишь из туалета, а вечеринка уже закончилась. До 06:50 нужно собрать шесть вещей и покинуть клуб. Значки появляются рядом с вещами. После последней находки иди к двойной двери между WC и лаунжем.

| Управление | Действие |
| --- | --- |
| WASD, Shift | Идти, бежать |
| Мышь | Осмотреться. Если курсор свободен, зажать левую кнопку |
| E, пробел или щелчок | Взять вещь, выйти из клуба |
| H | Показать или скрыть маршрут |
| F, M | Фонарь, звук |
| Esc или P | Пауза |
| 1–6 | Танцпол, пульт, балкон, лаунж, санузел и бар в свободной прогулке |

На телефоне веди пальцем слева для ходьбы, справа для обзора. Чтобы забрать предмет, нажми появившуюся кнопку. На паузе и при смене вкладки отсчёт останавливается. Лучшее время сохраняется в этом браузере.

## Разработка

Для локальной разработки запусти статический HTTP-сервер из корня проекта. Сборка и сторонние библиотеки не нужны. Для игры требуются WebGL 2 и DecompressionStream. GitHub Pages публикует корень ветки `main`.

- `index.html` и `style.css` содержат меню, интерфейс квеста и стили.
- `quest.js` описывает вещи, таймер, столкновения и поиск пути до ближайшей доступной цели.
- `phase.js` управляет камерой, WebGL, звуком, инвентарём и экранами игры.
- `club.bin` и `gear.bin` содержат сжатые gzip потоки треугольников из Blender. Вершина занимает 14 байт. Координаты int16 × 3 в масштабе 1/480 м, нормали int8 × 3 в масштабе 1/126, номер материала uint8 и UV uint16 × 2. Порядок байтов little-endian. Не добавляй заголовок Content-Encoding для этих файлов, распаковку выполняет клиент.
- `props.bin` хранит локальные сетки Poly Haven в том же формате, с точностью 1/4096 м. В `haven.js` перечислены диапазоны вершин, координаты, повороты и масштабы объектов. Одинаковые предметы отрисовываются через WebGL 2 instancing.
- `surface.jpg` и `detail.jpg` содержат 20 наборов текстур в сетке 4 × 5. Первый атлас хранит цвет с запечённым затенением, второй хранит компоненты XY нормали и шероховатость. У ламп старшая часть диапазона синего канала задаёт свечение.
- `ink.png` содержит 16 текстур для афиш, граффити, указателей и следов износа.

Команда `node test.cjs` проверяет модели, маршрут через все предметы до выхода, навигацию по подсказкам, паузу, победу и проигрыш по таймеру.

## Модели и материалы

Для клуба использованы [ресурсы Poly Haven под лицензией CC0](https://polyhaven.com/license). Для браузера уменьшено число полигонов, собраны атласы материалов и настроено освещение. Часы у выхода и в санузле отсчитывают время квеста с 06:47 до 06:50. Модель очков связана с инвентарём. Пульт с четырьмя деками и микшером сделан для PHASE.

| Ресурс | Авторы |
| --- | --- |
| [Sofa 02](https://polyhaven.com/a/sofa_02) | Kirill Sannikov |
| [Coffee Table Round 01](https://polyhaven.com/a/coffee_table_round_01) | Ulan Cabanilla |
| [Bar Chair Round 01](https://polyhaven.com/a/bar_chair_round_01) | Dairon Sanchez |
| [Wet Floor Sign 01](https://polyhaven.com/a/WetFloorSign_01) | Fran Calvente |
| [Metal Trash Can](https://polyhaven.com/a/metal_trash_can) | GurJas Studios |
| [Trashbag](https://polyhaven.com/a/trashbag) | Benny Weimer |
| [Plastic Broom](https://polyhaven.com/a/plastic_broom) | L |
| [All Purpose Cleaner](https://polyhaven.com/a/all_purpose_cleaner) | Kuutti Siitonen |
| [Boombox](https://polyhaven.com/a/boombox) | Thomas Paul Mouilleron |
| [Classic Laptop](https://polyhaven.com/a/classic_laptop) | Arrangemonk |
| [Round Spectacles](https://polyhaven.com/a/round_spectacles) | Sean Buckley |
| [Hanging Industrial Lamp](https://polyhaven.com/a/hanging_industrial_lamp) | Kuutti Siitonen |
| [Wall Clock](https://polyhaven.com/a/wall_clock) | PierreB3D |
| [Security Camera 01](https://polyhaven.com/a/security_camera_01) | Alexander Otterbeck, Yann Kervran |
| [Industrial Caged Sconce](https://polyhaven.com/a/industrial_caged_sconce) | Ulan Cabanilla |
| [Wine Bottles 01](https://polyhaven.com/a/wine_bottles_01) | Rico Cilliers, Jurita Burger |
| [Concrete Floor Worn 001](https://polyhaven.com/a/concrete_floor_worn_001) | Dimitrios Savva, Rico Cilliers |
