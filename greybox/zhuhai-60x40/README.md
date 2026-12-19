# 珠海剥皮人 · 60 × 40 小区灰框

用浏览器直接打开 Zhuhai-60x40.html。支持 WebGL 2，无需联网。首屏按 2∶1 斜二投影显示完整首层，选择「楼群外观」查看上层。C 切换剖切，空格回到首层，拖动平移，滚轮缩放。原图对照模式用正上方视图作校对，点击画面返回。导出 PNG 保存斜二视图，GLB 按当前可见分组导出整个场景。

## 原版数据

来源 https://github.com/obtusecat12/zhuhaiskingame2/tree/7771cc459078277409cb7b05629eba50c696d646 。src/reference.png 是运行原游戏的 drawTiles 和 drawObjects 输出的底图，去除了黑夜、人物和界面。src/map.json 保存地图、原始碰撞、房间和物件坐标。原始地图含第 40 行空白区。

按原图顺序放置 A 至 E 栋和 10 个房间。B 栋南门带锁，C 栋南侧为烟酒店，东北角原卷闸门后补了小卖部陈设。保持东北店内在原游戏中的封闭状态。原始 85 个对象包含窗户、门、可交互物件、灯和装饰。玩家、敌人出生点保留在数据中。首层墙体按墙轴建模，室内陈设和靠墙厚度属灰框设计。上层只有建筑外壳。每格取 1.25 米，X 向东、Z 向南、Y 向上，格子中心为 ((tx−29.5)×1.25, 地表高, (ty−19.5)×1.25)。

## 增补与校验

当前版本的程序贴图中未定位到警车、滑梯与水池。这三项依据描述重建，分别位于东南停车坪、西南游乐区和东侧车棚旁。按钮可分别控制警车、游乐区、水池、街坊设施及室内陈设。隐藏增补会保留原地图物件、建筑与基础铺地。树池预留给后续 2.5D 植被。

exports 的两份 GLB 任选一份导入。Cut 为首层，另一份含楼体。PNG 有全景和局部，QA.json 保存核对结果。通行测试使用 5 厘米世界网格、0.22 米角色半径和主要物件近似占地。普通门可以打开，B 栋在解锁前有两间不可达。模型用于空间检查，尚未接入原游戏。门扇为静态示意，通行图按开门后计算，装饰物的几何轮廓不等于实际碰撞。

exports/layers 内为同一相机首层数据，3072 × 2112，32 px/m。01 为灰框，02 为硬遮挡，03 为世界法线，04 为高度（米数为 24R/255 − 0.1），05_depth16 以 256R+B 记录零高度投影深度，A 为遮挡，G 为高处遮挡提示。05_walk_nav 用零高平面索引，R≥128 表示可走，G 为投影高度的四倍，B 区分室内地板与室外地面。06_water_map 用 R=96 标记池水，静态灰模阶段未加动画。world_grid 的 R 为可行走主连通区，G 为原图初始阻挡，B 为标高毫米数。06_scene_meta.json 保存相机和坐标。

## 重建

进入 src 运行 npm install，再运行 npm run build 和 node check.mjs。使用 Three.js r165 及 nb3-pixel-scene-craft 的 Mode A 模板，许可在 src 内。world.js 控制模型和图层，main.js 控制预览，passes.js 生成材质通道。

如需重新导出，从根目录运行以下命令。需要 Python、ImageMagick 7 和 Chromium，已安装浏览器可用 CHROME_PATH 指定路径。

```sh
python -m pip install playwright scipy numpy
python -m playwright install chromium
python export.py cut all plan map panel play pool shops tobacco
python validate.py
python check_placement.py
python layers.py
python smoke.py
```
