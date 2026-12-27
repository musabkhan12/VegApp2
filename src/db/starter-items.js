'use strict';
// The example items a new shop starts with.
// name, local name, category, emoji, pack size, unit, price, photo, about, how to keep it
const STARTER = [
  ['Tomato', 'Tamatar', 'Sabzi', '🍅', 0.5, 'kg', 20, 'tomato', 'Red, juicy tomatoes for gravy, salad and chutney.', 'Keep outside until fully ripe, then in the fridge.'],
  ['Onion', 'Pyaaz', 'Sabzi', '🧅', 1, 'kg', 35, 'onion', 'Red onions for everyday cooking.', 'Keep in a dry, airy basket, away from potatoes.'],
  ['Potato', 'Aloo', 'Sabzi', '🥔', 1, 'kg', 30, 'potato', 'All-purpose potatoes for sabzi, paratha and fries.', 'Keep in a cool, dark place. Not in the fridge.'],
  ['Carrot', 'Gajar', 'Sabzi', '🥕', 0.5, 'kg', 25, 'carrot', 'Crunchy carrots for salad, sabzi and halwa.', 'Cut off the leaves and keep in the fridge.'],
  ['Brinjal', 'Baingan', 'Sabzi', '🍆', 0.5, 'kg', 25, 'brinjal', 'Glossy purple brinjals for bharta and sabzi.', 'Use within 3 to 4 days.'],
  ['Cucumber', 'Kheera', 'Sabzi', '🥒', 0.5, 'kg', 25, 'cucumber', 'Cool and crisp for salad and raita.', 'Keep dry, in the fridge.'],
  ['Capsicum', 'Shimla Mirch', 'Sabzi', '🫑', 0.25, 'kg', 25, 'capsicum', 'Green capsicum for sabzi, noodles and pulao.', 'Keep unwashed in the fridge.'],
  ['Green Peas', 'Matar', 'Sabzi', '🫛', 0.5, 'kg', 40, 'peas', 'Peas in the pod, to shell at home.', 'Shell and freeze to keep them longer.'],
  ['Broccoli', 'Broccoli', 'Sabzi', '🥦', 1, 'piece', 45, 'broccoli', 'One head of broccoli for stir fry and soup.', 'Keep in the fridge and use within 4 days.'],
  ['Sweet Corn', 'Makai', 'Sabzi', '🌽', 2, 'piece', 30, 'corn', 'Sweet yellow corn to boil or roast.', 'Best eaten fresh, within 2 days.'],
  ['Spinach', 'Palak', 'Patta', '🥬', 1, 'bunch', 20, 'spinach', 'Leafy palak for dal, sabzi and paratha.', 'Wrap in a dry cloth or paper and keep in the fridge.'],
  ['Coriander', 'Dhaniya', 'Patta', '🌿', 1, 'bunch', 10, 'coriander', 'Fresh dhaniya for garnish and chutney.', 'Stand the stems in a little water, in the fridge.'],
  ['Garlic', 'Lehsun', 'Masala', '🧄', 0.25, 'kg', 50, 'garlic', 'Whole garlic bulbs for tadka and paste.', 'Keep dry and airy, outside the fridge.'],
  ['Ginger', 'Adrak', 'Masala', '🫚', 0.25, 'kg', 30, 'ginger', 'Fresh adrak for chai, gravy and paste.', 'Keep unpeeled in the fridge.'],
  ['Green Chilli', 'Hari Mirch', 'Masala', '🌶️', 0.1, 'kg', 10, 'chilli', 'Hot green chillies.', 'Remove the stems and keep dry in the fridge.'],
  ['Lemon', 'Nimbu', 'Masala', '🍋', 4, 'piece', 20, 'lemon', 'Juicy lemons for nimbu pani, salad and pickle.', 'Keep in a closed box in the fridge.'],
  ['Okra', 'Bhindi', 'Sabzi', '🫛', 0.5, 'kg', 30, 'okra', 'Tender bhindi for a quick sabzi.', 'Keep dry. Wash only just before cooking.'],
  ['Cabbage', 'Patta Gobhi', 'Sabzi', '🥬', 1, 'piece', 30, 'cabbage', 'One firm cabbage for sabzi and salad.', 'Keep whole in the fridge.'],
  ['Beetroot', 'Chukandar', 'Sabzi', '🫜', 0.5, 'kg', 30, 'beetroot', 'Beetroot for salad, juice and halwa.', 'Cut off the leaves and keep in the fridge.'],
  ['Mushroom', 'Khumb', 'Sabzi', '🍄', 0.2, 'kg', 45, 'mushroom', 'Button mushrooms for masala and soup.', 'Keep in a paper bag in the fridge. Use within 3 days.'],
  ['Banana', 'Kela', 'Fruits', '🍌', 6, 'piece', 35, 'banana', 'Ripe bananas, ready to eat.', 'Keep outside, away from other fruits.'],
  ['Apple', 'Seb', 'Fruits', '🍎', 0.5, 'kg', 90, 'apple', 'Crisp red apples.', 'Keep in the fridge to stay crisp.'],
  ['Mango', 'Aam', 'Fruits', '🥭', 1, 'kg', 120, 'mango', 'Sweet, juicy mangoes.', 'Ripen outside, then keep in the fridge.'],
  ['Pomegranate', 'Anaar', 'Fruits', '🍎', 0.5, 'kg', 95, 'pomegranate', 'Red anaar for salad, raita and juice.', 'Keep whole in the fridge.'],
  ['Guava', 'Amrood', 'Fruits', '🍐', 0.5, 'kg', 40, 'guava', 'Fragrant guavas, best with a pinch of masala.', 'Eat within 2 to 3 days once ripe.'],
  ['Papaya', 'Papita', 'Fruits', '🍈', 1, 'piece', 55, 'papaya', 'One ripe papaya.', 'Once cut, cover and keep in the fridge.'],
  ['Watermelon', 'Tarbooz', 'Fruits', '🍉', 1, 'piece', 80, 'watermelon', 'One whole watermelon.', 'Once cut, cover and use within 2 days.'],
];

module.exports = { STARTER };
