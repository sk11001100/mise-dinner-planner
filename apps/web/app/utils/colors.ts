/** One colour per dish, used on the timeline, in step lists and in cook mode. */
const DISH_COLORS = ['#c2562f', '#5f7d5a', '#c98a2b', '#4f6d8a', '#8a5a7a', '#3f7f7a', '#9a6b3f', '#6a5f9e']

export const dishColor = (index: number) => DISH_COLORS[index % DISH_COLORS.length]
