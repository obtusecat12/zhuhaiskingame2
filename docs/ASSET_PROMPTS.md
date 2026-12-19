# 《珠海剥皮人》手动替换真像素资产指南（Google Flow / NB3 工作流）

你可以随时用 Google Flow / NB3 或任意生图工具手动生成单张素材，并一键替换游戏中的对应贴图，**无需修改任何 JS 代码**！

---

## 一、三步替换流程

1. **生成素材**：使用下方对应条目的 Prompt（已严格锁死**真像素画风格** + **纯正透视零斜角** + **纯品红 `#FF00FF` 背景**）。
2. **放入覆盖目录**：将图片命名为对应资产名，放入仓库根目录的 `assets_raw/` 文件夹：
   - 例如替换公用电话亭：`assets_raw/o_phone.png`（也支持 `.jpg` / `.webp`）
   - 例如替换书架：`assets_raw/o_bookshelf.png`
   - 例如替换整套外立面母版：`assets_raw/tp_facade_mosaic.png`
3. **一键量化烘焙**：在项目根目录执行：
   ```bash
   python3 scripts/quantize_asset.py
   ```
   脚本会自动完成：
   - 去品红背景 + 边缘紫边净化
   - `BOX` 像素块降采样 + 4×4 Bayer 细微有序抖动 + Median-Cut 有限色板量化（20~36色真像素质感）
   - 自动更新 `assets/*.png`（刷新浏览器即可实时生效，游戏引擎会自动烘焙 Sobel 切线法线与材质遮光图！）

---

## 二、通用风格锁死后缀（每条 Prompt 必带）

```text
Authentic 16-bit realistic pixel art, STRICTLY FRONT-FACING flat orthographic top-down RPG 3/4 view (0 degree horizontal alignment, NOT angled, NOT 45-degree isometric), crisp countable hard pixels, limited 24-color muted 1980s South China retro palette, subtle ordered pixel dithering, realistic subtle shading, zero blurry anti-aliasing, centered on solid flat pure magenta #FF00FF background with generous margin and zero cast ground shadow.
```

---

## 三、核心资产 Prompt 对照表

| 放入 `assets_raw/` 文件名 | 对应游戏物件 | 推荐 Prompt 要点 |
|---|---|---|
| `o_phone.png` | 80年代中国邮电公用电话亭 | 1980s China Posts & Telecom (中国邮电) dark green and cream weathered metal & glass street public payphone booth, flat green canopy, warm cream top lightbox reading `公用电话`, green wall coin payphone inside, NOT a British red phone box |
| `o_drain.png` | 马路铸铁雨水篦子 | Straight 90-degree top-down orthographic view of a rusty cast-iron stormwater drain grate embedded in dark wet asphalt edge, crisp pixel bars, no curves |
| `o_bookshelf.png` | 老式木书架 | Front-facing 1980s Chinese dark varnished wooden bookshelf packed with vintage paperbacks, enamel mug, alarm clock |
| `o_stove.png` | 蜂窝煤炉+铁锅 | Front-facing 1980s Chinese honeycomb coal briquette stove with glowing ember crack and cast-iron wok on top |
| `o_mailbox.png` | 居民楼绿铁信报箱 | Front-facing 1980s Chinese weathered dark green wall-mounted metal multi-slot mailbox bank with peeling paint |
| `o_butcher_table.png` | 凶宅木案板与菜刀 | Front-facing heavy blood-stained wooden butcher chopping table with steel cleaver and dark rags |
| `o_bed.png` | 老式铁艺/木床 | Front-facing 1980s Chinese apartment bed with folded floral cotton quilt and mosquito-net poles |
| `o_cabinet.png` | 80年代大立柜 | Front-facing 1980s Chinese dark lacquered double-door wardrobe with small mirror |
| `o_tv.png` | 18寸显像管彩电 | Front-facing 1980s CRT television on wooden stand with rabbit-ears antenna and pale blue static screen |
| `o_sign_shop.png` | 康宁副食小卖部招牌 | Flat front-facing weathered red sheet-metal signboard (blank center for pixel text) with rusty corrugated tin rain awning below |
| `o_sign_barber.png` | 红星理发招牌 | Flat front-facing yellowed cream acrylic lightbox signboard (blank center) with blue-white striped canvas awning below |
| `o_sign_video.png` | 百乐录像厅招牌 | Flat front-facing dark navy signboard with glowing cyan neon tube border (blank center) and faded red velvet entrance curtain below |
| `o_sign_tobacco.png` | 烟酒副食士多招牌 | Flat front-facing weathered dark green enamel metal signboard (blank center) with tin awning below |
| `tp_facade_mosaic.png` | 多层竖条黑缝马赛克外立面母版 | Front-facing elevation of a 1980s Guangdong/Zhuhai 4-story apartment facade covered in vertical narrow white mosaic tiles with dark grey-black vertical grout lines, recessed balconies, hanging laundry, iron burglar cages, AC units, drainage pipes, concrete plinth with moss and brick peel |
| `o_roof_tank.png` | 天台水泥水箱与鱼骨天线 | Front-facing weathered grey concrete rooftop water tank with rusty ladder and old aluminum TV fishbone antenna |
| `surf_asphalt.png` | 128×128 无缝湿柏油路面 | Seamless 4x4 tileable straight top-down pixel art wet cracked dark asphalt road texture with damp stains and subtle grit |
