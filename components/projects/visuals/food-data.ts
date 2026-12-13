// Raw edible portions in the FDA reference table. Equal-weight values are
// estimates because the original values are rounded to whole units.
export const fruits = [
  { name: 'Apple', grams: 242, energy: 130, carbs: 34, potassium: 260, fibre: 5 },
  { name: 'Banana', grams: 126, energy: 110, carbs: 30, potassium: 450, fibre: 3 },
] as const

export const fruitSource = 'https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/raw-fruits-poster-text-version-accessible-version'
