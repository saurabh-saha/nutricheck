// A small emoji for a logged food, from its name (Indian and everyday foods first), else from its biggest macro.
// Pure: used by the meal lists, tested without a screen.

const RULES = [
  [/omelet|omelette|egg|anda|bhurji/, "🍳"],
  [/chicken|tandoori|tikka|wings|nugget/, "🍗"],
  [/mutton|lamb|beef|steak|pork|bacon|keema|kebab|kabab|sausage|ham\b/, "🥩"],
  [/fish|salmon|tuna|prawn|shrimp|crab|sardine/, "🐟"],
  [/biryani|pulao|pulav|rice|khichdi|fried rice/, "🍚"],
  [/roti|chapati|chapathi|phulka|paratha|naan|kulcha|puri|thepla/, "🫓"],
  [/bread|toast|sandwich|bun\b|pav\b|bagel|croissant/, "🍞"],
  [/pizza/, "🍕"],
  [/burger/, "🍔"],
  [/pasta|spaghetti|noodle|maggi|macaroni|chowmein|hakka/, "🍝"],
  [/dosa|uttapam|pancake|crepe|waffle/, "🥞"],
  [/idli|idly|dhokla|momo|dumpling/, "🥟"],
  [/coffee|tea\b|chai|latte/, "☕"],
  [/paneer|cheese|tofu/, "🧀"],
  [/dal\b|daal|lentil|sambar|rajma|chana|chole|curry|masala|gravy|sabzi|sabji|korma/, "🍛"],
  [/soup|stew|broth|rasam/, "🍲"],
  [/milk|curd|yogurt|yoghurt|dahi|lassi|buttermilk|chaas|whey|shake/, "🥛"],
  [/juice|smoothie|cola|soda|lemonade|nimbu|sherbet/, "🥤"],
  [/water|coconut water/, "💧"],
  [/oats|oatmeal|poha|upma|cereal|muesli|granola|porridge|daliya|semolina|sooji/, "🥣"],
  [/salad|cucumber|carrot|spinach|palak|broccoli|veg\b|vegetable|bhindi|gobi|cabbage|beans/, "🥗"],
  [/banana/, "🍌"],
  [/apple/, "🍎"],
  [/mango|papaya|orange|grape|melon|berry|berries|fruit|pineapple|guava|pomegranate|kiwi/, "🍓"],
  [/almond|cashew|peanut|walnut|nuts?\b|pista|seeds?\b|trail mix/, "🥜"],
  [/potato|aloo|fries|chips|samosa|pakora|bhaji|vada|kachori|chaat/, "🍟"],
  [/cake|brownie|cookie|biscuit|chocolate|ice cream|gulab|jalebi|ladoo|laddu|halwa|kheer|sweet|dessert|pudding|donut|doughnut/, "🍰"],
];

/** The emoji for a food name; `nutrition` ({ protein, carbs, fat }) picks one by the biggest macro when the name says nothing. */
export function foodIcon(name = "", nutrition = null) {
  const text = String(name).toLowerCase();
  for (const [re, icon] of RULES) if (re.test(text)) return icon;
  if (nutrition) {
    const p = Number(nutrition.protein) || 0, c = Number(nutrition.carbs) || 0, f = Number(nutrition.fat) || 0;
    const top = Math.max(p, c, f);
    if (top > 0) return top === p ? "🍗" : top === f ? "🥑" : "🍚";
  }
  return "🍽️";
}
