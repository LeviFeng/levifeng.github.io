---
title: Drawing the blue hills on this site
date: 2026-12-12
category: Graphics
summary: A grid, a little math, and a slider to play with the shape of a hill.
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

```js
function project(u, v, z) {
  const x = 125 + 390 * u - 100 * v
  const y = 124 + 98 * v - 140 * z
  return [x, y]
}
```

Increasing $u$ moves a point to the right. Increasing $v$ moves it down and left, giving the sheet its slant. The last term subtracts height because the screen's vertical coordinate increases downward.

## From one hill to a landscape

The demo draws 29 rows. The home page also connects adjacent rows, adds several hills of different widths, and subtracts a small one to carve out a valley. Some grid lines disappear behind the tallest peak because the rows are drawn from back to front.

The home page drawing only needs to be calculated once. The build script saves the resulting SVG inside the page. The little hill above has a different job, so it recalculates the points whenever you move the slider.
