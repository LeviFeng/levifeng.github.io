---
title: Drawing the blue hills on this site
date: 2026-12-12
category: Graphics
summary: Shape a hill with a slider, then see how two waves set the grid in motion.
cover: hill
---
The blue landscape on the [home page](../index.html) starts as a flat sheet of graph paper. Pick a point near the middle and pull it up. The lines bend around it. Pull up another point a little farther away and you get a ridge.

Here's a smaller version with one hill. Move the slider to change its width. Watch the sides as the peak stays in place.

[hill-demo]

## Give each point a height

The grid uses two coordinates, $u$ and $v$, both running from zero to one. Put the center of the hill at $(0.5, 0.5)$. Its height comes from a Gaussian function.

$$
z = \exp\left(-\left(\frac{u-0.5}{w}\right)^2-\left(\frac{v-0.5}{0.3}\right)^2\right)
$$

The slider sets $w$. At the center, the two differences are zero, so the height is always one. Move away from the center along the $u$ axis and the width starts to matter. A large $w$ makes the height fall more slowly.

A useful landmark is one width away from the peak. At that point on the centerline, the height is $e^{-1}$, about 37% of the peak, whatever width you choose.

## Put the grid on a screen

An SVG drawing needs just two coordinates. Here is the projection used in the small demo.

```js {3}
function project(u, v, z) {
  const x = 125 + 390 * u - 100 * v
  const y = 124 + 98 * v - 140 * z
  return [x, y]
}
```

Increasing $u$ moves a point to the right. Increasing $v$ moves it down and left, giving the sheet its slant. The last term subtracts height because the screen's vertical coordinate increases downward.

## From one hill to a landscape

The demo draws 29 rows. The home page also connects adjacent rows and adds several hills of different widths. Subtracting two smaller hills carves out the valleys. Some grid lines disappear behind the tallest peak because the rows are drawn from back to front.

## Set the surface in motion

Try watching the blue dot near the peak on the home page. It moves with the grid. The hill holds its shape while smaller waves run across it.

The build script saves a still drawing as SVG. In the browser, a canvas reads the original points from that drawing and adds a small offset to each one. Here is the vertical part of the motion at full strength, away from the top edge.

```js {2-3}
function wave(u, v, seconds) {
  return 9 * Math.sin(8 * u + 3 * v - 0.86 * seconds)
       + 5 * Math.sin(5 * u - 5 * v + 0.54 * seconds)
}
```

The first wave travels roughly to the right, and the second crosses it at an angle. Together they can move a point by at most 14 drawing units. Each frame starts from the same original coordinates. If you added the offset to the previous frame instead, the shape would depend on how many frames the browser happened to draw.

Move the pointer over the grid and a small patch rises toward it. The effect fades to zero at the edge of a circle, so the rest of the landscape keeps moving undisturbed.

The readout in the bottom left follows the nearest grid point. Its $x$ and $y$ values are the grid coordinates $u$ and $v$. The $z$ value is the current height divided by 166, the amplitude of the tallest Gaussian. Pause the animation and move along a ridge to see how the height changes without the waves moving under your pointer.

The [drawing code](https://github.com/LeviFeng/levifeng.github.io/blob/main/scripts/art.mjs) and the [animation code](https://github.com/LeviFeng/levifeng.github.io/blob/main/public/terrain.js) live in separate files. If you want to experiment, try removing the second wave. The regularity of the first one becomes much easier to see.
