import { fruits, fruitSource } from './food-data'
import { Bars, ProjectExplorer } from './project-explorer'

const nutrients = [
  { key: 'energy', label: 'Energy', unit: 'kcal', digits: 0 },
  { key: 'carbs', label: 'Carbohydrate', unit: 'g', digits: 1 },
  { key: 'potassium', label: 'Potassium', unit: 'mg', digits: 0 },
] as const

export function FoodResults() {
  return (
    <ProjectExplorer id="nutrients" title="An apple and a banana" context="Worked example · FDA fruit data"
      views={nutrients.map(({ key, label, unit, digits }) => {
        const [apple, banana] = fruits
        const a = apple[key] * 100 / apple.grams
        const b = banana[key] * 100 / banana.grams
        return {
          label,
          title: label + ' per 100 g of edible fruit',
          graphic: <Bars unit={' ' + unit} digits={digits} highlight={1} rows={[[apple.name, a], [banana.name, b]]} />,
          value: (b / a).toFixed(1) + '×',
          caption: 'as much ' + label.toLowerCase() + ' in banana at equal weight',
          explanation: 'A large apple weighs 242 g and supplies ' + apple[key] + ' ' + unit + '. A medium banana weighs 126 g and supplies ' + banana[key] + ' ' + unit + '. Scaling the rounded label values to 100 g gives an approximate comparison.',
          source: ['See the original portions', fruitSource],
        }
      })} />
  )
}
