import os
import urllib.request
import json

from django.core.management.base import BaseCommand
from django.db import transaction

from core.models import Restaurant, Menu, MenuCategory

# ---------------------------------------------------------------------------
# Real restaurant names, addresses, and phone numbers
# ---------------------------------------------------------------------------
RESTAURANTS = [
    {
        "name": "The Italian Kitchen",
        "address": "123 Via Roma, Milan",
        "phone": "+39-02-1234-001",
    },
    {
        "name": "Sakura Sushi House",
        "address": "456 Cherry Blossom St, Tokyo",
        "phone": "+81-3-9876-001",
    },
    {
        "name": "Le Petit Bistro",
        "address": "789 Rue de Lyon, Paris",
        "phone": "+33-1-2345-001",
    },
    {
        "name": "Mumbai Spice",
        "address": "101 Curry Ave, Mumbai",
        "phone": "+91-22-6789-001",
    },
    {
        "name": "Seoul BBQ Grill",
        "address": "202 Bulgogi Rd, Seoul",
        "phone": "+82-2-3456-001",
    },
    {
        "name": "Bangkok Street Eats",
        "address": "303 Pad Thai Ln, Bangkok",
        "phone": "+66-2-5678-001",
    },
    {
        "name": "New York Deli",
        "address": "404 Broadway, New York",
        "phone": "+1-212-555-001",
    },
    {
        "name": "Cairo Kebab House",
        "address": "505 Nile St, Cairo",
        "phone": "+20-2-7890-001",
    },
    {
        "name": "Lisbon Seafood Co",
        "address": "606 Atlantic Ave, Lisbon",
        "phone": "+351-21-1234-001",
    },
    {
        "name": "Mexico City Taqueria",
        "address": "707 Fiesta Blvd, Mexico City",
        "phone": "+52-55-4321-001",
    },
    {
        "name": "Berlin Currywurst",
        "address": "808 Hauptstrasse, Berlin",
        "phone": "+49-30-9876-001",
    },
    {
        "name": "Dragon Palace",
        "address": "909 Noodle Rd, Beijing",
        "phone": "+86-10-6543-001",
    },
    {
        "name": "Athens Grill",
        "address": "111 Olympus Way, Athens",
        "phone": "+30-21-8765-001",
    },
    {
        "name": "Little Hanoi",
        "address": "222 Pho St, Hanoi",
        "phone": "+84-24-3456-001",
    },
    {
        "name": "Buenos Aires Steakhouse",
        "address": "333 Pampas Ave, Buenos Aires",
        "phone": "+54-11-7890-001",
    },
    {
        "name": "Istanbul Kofte",
        "address": "444 Bosphorus Rd, Istanbul",
        "phone": "+90-212-2345-001",
    },
    {
        "name": "Marrakech Tagine",
        "address": "555 Medina Ln, Marrakech",
        "phone": "+212-5-6789-001",
    },
    {
        "name": "Sydney Fish Market",
        "address": "666 Harbour St, Sydney",
        "phone": "+61-2-3456-001",
    },
    {
        "name": "Rome Pizzeria",
        "address": "777 Colosseum Sq, Rome",
        "phone": "+39-06-5678-001",
    },
    {
        "name": "Amsterdam Pancake House",
        "address": "888 Canal St, Amsterdam",
        "phone": "+31-20-7890-001",
    },
    {
        "name": "Tandoori Night",
        "address": "12 Spice Garden, Delhi",
        "phone": "+91-11-2345-002",
    },
    {
        "name": "Osaka Ramen Bar",
        "address": "34 Dotonbori, Osaka",
        "phone": "+81-6-8765-002",
    },
    {
        "name": "Madrid Tapas",
        "address": "56 Gran Via, Madrid",
        "phone": "+34-91-3456-002",
    },
    {
        "name": "Saigon Pho",
        "address": "78 Le Loi Blvd, Ho Chi Minh",
        "phone": "+84-28-5678-002",
    },
    {
        "name": "London Pie Shop",
        "address": "90 Baker St, London",
        "phone": "+44-20-7890-002",
    },
    {
        "name": "Jakarta Nasi Goreng",
        "address": "11 Merdeka Sq, Jakarta",
        "phone": "+62-21-6789-002",
    },
    {
        "name": "Havana Salsa Kitchen",
        "address": "23 Malecon, Havana",
        "phone": "+53-7-1234-002",
    },
    {
        "name": "Copenhagen Smørrebrød",
        "address": "45 Nyhavn, Copenhagen",
        "phone": "+45-32-4567-002",
    },
    {
        "name": "Dubai Shawarma Palace",
        "address": "67 Sheikh Zayed Rd, Dubai",
        "phone": "+971-4-5678-002",
    },
    {
        "name": "Nairobi Nyama Choma",
        "address": "89 Kenyatta Ave, Nairobi",
        "phone": "+254-20-2345-002",
    },
    {
        "name": "Stockholm Meatball Co",
        "address": "10 Gamla Stan, Stockholm",
        "phone": "+46-8-6789-003",
    },
    {
        "name": "Singapore Chili Crab",
        "address": "32 Sentosa Way, Singapore",
        "phone": "+65-6543-003",
    },
    {
        "name": "Warsaw Pierogi House",
        "address": "54 Old Town, Warsaw",
        "phone": "+48-22-3456-003",
    },
    {
        "name": "Lima Ceviche Spot",
        "address": "76 Miraflores, Lima",
        "phone": "+51-1-7890-003",
    },
    {
        "name": "Dublin Pub Grub",
        "address": "98 Temple Bar, Dublin",
        "phone": "+353-1-5678-003",
    },
    {
        "name": "Manila Lechon",
        "address": "21 Rizal Park, Manila",
        "phone": "+63-2-2345-003",
    },
    {
        "name": "Vienna Schnitzel Haus",
        "address": "43 Ringstrasse, Vienna",
        "phone": "+43-1-8765-003",
    },
    {
        "name": "Casablanca Couscous",
        "address": "65 Hassan II, Casablanca",
        "phone": "+212-5-3456-003",
    },
    {
        "name": "Prague Czech Brewery",
        "address": "87 Old Town Sq, Prague",
        "phone": "+420-2-5678-003",
    },
    {
        "name": "Bali Buddha Bowl",
        "address": "109 Ubud Rd, Bali",
        "phone": "+62-361-7890-003",
    },
    {
        "name": "Budapest Goulash",
        "address": "14 Danube St, Budapest",
        "phone": "+36-1-4567-004",
    },
    {
        "name": "Taipei Night Market",
        "address": "36 Ximending, Taipei",
        "phone": "+886-2-2345-004",
    },
    {
        "name": "Oslo Fjord Kitchen",
        "address": "58 Akershus, Oslo",
        "phone": "+47-22-6789-004",
    },
    {
        "name": "Beirut Mezze",
        "address": "70 Corniche, Beirut",
        "phone": "+961-1-3456-004",
    },
    {
        "name": "Scotland Haggis House",
        "address": "92 Royal Mile, Edinburgh",
        "phone": "+44-131-5678-004",
    },
    {
        "name": "Bangalore Dosa Express",
        "address": "13 MG Rd, Bangalore",
        "phone": "+91-80-7890-004",
    },
    {
        "name": "Helsinki Salmon Loft",
        "address": "35 Esplanade, Helsinki",
        "phone": "+358-9-2345-004",
    },
    {
        "name": "Tokyo Yakitori Lane",
        "address": "57 Shibuya, Tokyo",
        "phone": "+81-3-8765-004",
    },
    {
        "name": "San Francisco Clam Chowder",
        "address": "79 Fisherman's Wharf, San Francisco",
        "phone": "+1-415-555-004",
    },
    {
        "name": "Bogotá Arepa House",
        "address": "91 La Candelaria, Bogotá",
        "phone": "+57-1-5678-004",
    },
]

# ---------------------------------------------------------------------------
# Real menus per restaurant — each entry is a list of (name, price, category)
# Index i maps to RESTAURANTS[i]
# ---------------------------------------------------------------------------
MENUS = [
    # 0 - The Italian Kitchen
    [
        ("Margherita Pizza", 12.99, "Pizza"),
        ("Spaghetti Carbonara", 14.50, "Pasta"),
        ("Bruschetta al Pomodoro", 8.50, "Snacks"),
        ("Tiramisu", 7.00, "Desserts"),
        ("Espresso", 2.50, "Drinks"),
    ],
    # 1 - Sakura Sushi House
    [
        ("Salmon Nigiri (6 pcs)", 15.00, "Sushi"),
        ("California Roll (8 pcs)", 12.00, "Sushi"),
        ("Miso Soup", 4.50, "Soup"),
        ("Edamame", 5.50, "Snacks"),
        ("Green Tea Ice Cream", 4.00, "Desserts"),
    ],
    # 2 - Le Petit Bistro
    [
        ("Croissant Breakfast Set", 11.00, "Breakfast"),
        ("French Onion Soup", 9.50, "Soup"),
        ("Coq au Vin", 18.00, "Chicken"),
        ("Crème Brûlée", 7.50, "Desserts"),
        ("French Press Coffee", 3.50, "Drinks"),
    ],
    # 3 - Mumbai Spice
    [
        ("Butter Chicken", 13.99, "Indian"),
        ("Garlic Naan", 3.50, "Indian"),
        ("Biryani", 12.00, "Indian"),
        ("Mango Lassi", 4.50, "Drinks"),
        ("Gulab Jamun", 5.00, "Desserts"),
    ],
    # 4 - Seoul BBQ Grill
    [
        ("Korean BBQ Beef (Bulgogi)", 16.99, "BBQ"),
        ("Kimchi Fried Rice", 10.50, "Rice Bowls"),
        ("Tteokbokki", 8.00, "Snacks"),
        ("Soju", 6.00, "Drinks"),
        ("Patbingsu", 6.50, "Desserts"),
    ],
    # 5 - Bangkok Street Eats
    [
        ("Pad Thai", 10.99, "Thai"),
        ("Green Curry", 12.50, "Thai"),
        ("Tom Yum Soup", 7.50, "Soup"),
        ("Mango Sticky Rice", 5.50, "Desserts"),
        ("Thai Iced Tea", 3.00, "Drinks"),
    ],
    # 6 - New York Deli
    [
        ("Pastrami Reuben Sandwich", 13.50, "Sandwiches"),
        ("New York Cheesecake", 6.50, "Desserts"),
        ("Bagel with Lox", 9.00, "Breakfast"),
        ("Matzo Ball Soup", 7.00, "Soup"),
        ("Egg Cream", 4.00, "Drinks"),
    ],
    # 7 - Cairo Kebab House
    [
        ("Lamb Kebab Platter", 14.00, "Middle Eastern"),
        ("Falafel Wrap", 7.50, "Wraps"),
        ("Hummus", 5.00, "Snacks"),
        ("Baklava", 4.50, "Desserts"),
        ("Mint Tea", 2.50, "Drinks"),
    ],
    # 8 - Lisbon Seafood Co
    [
        ("Grilled Sardines", 12.00, "Seafood"),
        ("Bacalhau à Brás", 14.00, "Seafood"),
        ("Caldo Verde", 6.50, "Soup"),
        ("Pastel de Nata", 3.50, "Desserts"),
        ("Port Wine", 7.00, "Drinks"),
    ],
    # 9 - Mexico City Taqueria
    [
        ("Tacos al Pastor (3 pcs)", 9.99, "Mexican"),
        ("Guacamole & Chips", 6.50, "Snacks"),
        ("Quesadilla", 8.00, "Mexican"),
        ("Churros", 4.50, "Desserts"),
        ("Horchata", 3.50, "Drinks"),
    ],
    # 10 - Berlin Currywurst
    [
        ("Currywurst with Fries", 8.50, "Fast Food"),
        ("Schnitzel Plate", 12.00, "Chicken"),
        ("Pretzel", 3.00, "Snacks"),
        ("Apple Strudel", 5.00, "Desserts"),
        ("Berliner Pilsner", 4.50, "Drinks"),
    ],
    # 11 - Dragon Palace
    [
        ("Kung Pao Chicken", 11.99, "Chinese"),
        ("Spring Rolls (4 pcs)", 5.50, "Snacks"),
        ("Fried Rice", 9.00, "Rice Bowls"),
        ("Mapo Tofu", 10.50, "Chinese"),
        ("Jasmine Tea", 2.00, "Drinks"),
    ],
    # 12 - Athens Grill
    [
        ("Gyros Plate", 11.50, "Middle Eastern"),
        ("Greek Salad", 8.50, "Salads"),
        ("Spanakopita", 6.00, "Snacks"),
        ("Baklava", 4.50, "Desserts"),
        ("Frappé Coffee", 3.50, "Drinks"),
    ],
    # 13 - Little Hanoi
    [
        ("Pho Bo", 10.50, "Soup"),
        ("Bánh Mì", 6.50, "Sandwiches"),
        ("Spring Rolls", 5.00, "Snacks"),
        ("Vietnamese Iced Coffee", 3.50, "Drinks"),
        ("Coconut Sticky Rice", 4.00, "Desserts"),
    ],
    # 14 - Buenos Aires Steakhouse
    [
        ("Argentinian Ribeye (300g)", 24.00, "Steak"),
        ("Chimichurri Fries", 6.00, "Snacks"),
        ("Empanadas (3 pcs)", 8.50, "Snacks"),
        ("Dulce de Leche Pancakes", 7.00, "Desserts"),
        ("Malbec Glass", 8.00, "Drinks"),
    ],
    # 15 - Istanbul Kofte
    [
        ("Izmir Köfte", 11.00, "Middle Eastern"),
        ("Lahmacun", 6.50, "Fast Food"),
        ("Piyaz Salad", 5.50, "Salads"),
        ("Künefe", 6.00, "Desserts"),
        ("Turkish Tea", 2.00, "Drinks"),
    ],
    # 16 - Marrakech Tagine
    [
        ("Lamb Tagine", 14.50, "Middle Eastern"),
        ("Couscous Royale", 12.00, "Middle Eastern"),
        ("Harira Soup", 6.00, "Soup"),
        ("Mint Tea", 2.50, "Drinks"),
        ("Moroccan Pastries", 4.50, "Desserts"),
    ],
    # 17 - Sydney Fish Market
    [
        ("Grilled Barramundi", 16.00, "Seafood"),
        ("Fish & Chips", 11.50, "Fast Food"),
        ("Oyster Kilpatrick (6 pcs)", 14.00, "Seafood"),
        ("Pavlova", 7.00, "Desserts"),
        ("Flat White", 4.00, "Drinks"),
    ],
    # 18 - Rome Pizzeria
    [
        ("Quattro Stagioni Pizza", 13.50, "Pizza"),
        ("Cacio e Pepe", 12.00, "Pasta"),
        ("Caprese Salad", 8.00, "Salads"),
        ("Gelato (2 scoops)", 4.50, "Desserts"),
        ("Aperol Spritz", 7.00, "Drinks"),
    ],
    # 19 - Amsterdam Pancake House
    [
        ("Dutch Pancake (Sweet)", 9.50, "Breakfast"),
        ("Stroopwafel", 3.50, "Desserts"),
        ("Apple Pancake", 10.00, "Breakfast"),
        ("Dutch Cheese Platter", 8.50, "Snacks"),
        ("Hot Chocolate", 3.50, "Drinks"),
    ],
    # 20 - Tandoori Night
    [
        ("Chicken Tandoori (Half)", 12.99, "Indian"),
        ("Dal Makhani", 9.50, "Indian"),
        ("Roti (2 pcs)", 2.50, "Indian"),
        ("Pista Kulfi", 4.50, "Desserts"),
        ("Masala Chai", 2.50, "Drinks"),
    ],
    # 21 - Osaka Ramen Bar
    [
        ("Tonkotsu Ramen", 12.00, "Soup"),
        ("Gyoza (6 pcs)", 6.50, "Snacks"),
        ("Karaage Chicken", 7.50, "Chicken"),
        ("Matcha Parfait", 5.50, "Desserts"),
        ("Ramune Soda", 3.00, "Drinks"),
    ],
    # 22 - Madrid Tapas
    [
        ("Patatas Bravas", 6.50, "Snacks"),
        ("Gambas al Ajillo", 10.00, "Seafood"),
        ("Jamon Iberico Plate", 14.00, "Snacks"),
        ("Churros con Chocolate", 5.00, "Desserts"),
        ("Sangria (Pitcher)", 12.00, "Drinks"),
    ],
    # 23 - Saigon Pho
    [
        ("Pho Ga (Chicken)", 10.00, "Soup"),
        ("Bun Thit Nuong", 9.50, "Rice Bowls"),
        ("Goi Cuon (2 pcs)", 5.00, "Snacks"),
        ("Vietnamese Coffee", 3.50, "Drinks"),
        ("Che Ba Mau", 4.00, "Desserts"),
    ],
    # 24 - London Pie Shop
    [
        ("Steak & Ale Pie", 11.50, "Fast Food"),
        ("Fish & Chips", 12.00, "Fast Food"),
        ("Bangers & Mash", 10.00, "Fast Food"),
        ("Sticky Toffee Pudding", 6.50, "Desserts"),
        ("Earl Grey Tea", 3.00, "Drinks"),
    ],
    # 25 - Jakarta Nasi Goreng
    [
        ("Nasi Goreng", 8.99, "Rice Bowls"),
        ("Satay Ayam (5 pcs)", 7.50, "Chicken"),
        ("Soto Ayam", 6.50, "Soup"),
        ("Es Teler", 3.50, "Desserts"),
        ("Kopi Luwak", 5.00, "Drinks"),
    ],
    # 26 - Havana Salsa Kitchen
    [
        ("Ropa Vieja", 12.50, "Mexican"),
        ("Cuban Sandwich", 8.50, "Sandwiches"),
        ("Tostones", 4.50, "Snacks"),
        ("Flan", 5.00, "Desserts"),
        ("Mojito", 7.00, "Drinks"),
    ],
    # 27 - Copenhagen Smørrebrød
    [
        ("Open-faced Shrimp Sandwich", 13.00, "Sandwiches"),
        ("Pickled Herring Plate", 10.50, "Seafood"),
        ("Danish Pastry", 4.50, "Desserts"),
        ("Elderflower Cordial", 3.50, "Drinks"),
        ("Carlsberg Draft", 5.00, "Drinks"),
    ],
    # 28 - Dubai Shawarma Palace
    [
        ("Chicken Shawarma Wrap", 9.00, "Wraps"),
        ("Mixed Grill Platter", 15.00, "Middle Eastern"),
        ("Fattoush Salad", 6.50, "Salads"),
        ("Umm Ali", 5.50, "Desserts"),
        ("Arabic Coffee", 3.00, "Drinks"),
    ],
    # 29 - Nairobi Nyama Choma
    [
        ("Nyama Choma (Grilled Goat)", 13.00, "BBQ"),
        ("Ugali & Sukuma Wiki", 6.50, "Healthy"),
        ("Samosas (4 pcs)", 5.00, "Snacks"),
        ("Mandazi", 3.00, "Desserts"),
        ("Tusker Lager", 4.00, "Drinks"),
    ],
    # 30 - Stockholm Meatball Co
    [
        ("Swedish Meatballs (10 pcs)", 11.50, "Fast Food"),
        ("Gravlax Plate", 14.00, "Seafood"),
        ("Lingonberry Pancakes", 7.00, "Breakfast"),
        ("Cinnamon Bun", 4.00, "Desserts"),
        ("Aquavit Shot", 6.00, "Drinks"),
    ],
    # 31 - Singapore Chili Crab
    [
        ("Chili Crab (1 kg)", 22.00, "Seafood"),
        ("Hainanese Chicken Rice", 10.50, "Rice Bowls"),
        ("Laksa", 9.50, "Soup"),
        ("Pandan Cake", 4.50, "Desserts"),
        ("Singapore Sling", 12.00, "Drinks"),
    ],
    # 32 - Warsaw Pierogi House
    [
        ("Pierogi (10 pcs)", 9.00, "Fast Food"),
        ("Bigos (Hunter's Stew)", 8.50, "Soup"),
        ("Polish Sausage Plate", 10.00, "BBQ"),
        ("Paczki", 3.50, "Desserts"),
        ("Kompot", 2.50, "Drinks"),
    ],
    # 33 - Lima Ceviche Spot
    [
        ("Ceviche Clásico", 12.00, "Seafood"),
        ("Lomo Saltado", 13.50, "Mexican"),
        ("Causa Rellena", 7.00, "Snacks"),
        ("Lucuma Ice Cream", 4.00, "Desserts"),
        ("Pisco Sour", 8.00, "Drinks"),
    ],
    # 34 - Dublin Pub Grub
    [
        ("Irish Stew", 10.50, "Soup"),
        ("Guinness Pie", 11.00, "Fast Food"),
        ("Bacon & Cabbage", 10.00, "Fast Food"),
        ("Brown Bread Pudding", 5.50, "Desserts"),
        ("Guinness Pint", 5.50, "Drinks"),
    ],
    # 35 - Manila Lechon
    [
        ("Lechon Kawali", 10.00, "BBQ"),
        ("Chicken Adobo", 9.50, "Chicken"),
        ("Sinigang na Baboy", 8.50, "Soup"),
        ("Halo-Halo", 5.00, "Desserts"),
        ("Calamansi Juice", 2.50, "Drinks"),
    ],
    # 36 - Vienna Schnitzel Haus
    [
        ("Wiener Schnitzel", 14.00, "Chicken"),
        ("Sachertorte", 6.50, "Desserts"),
        ("Käsespätzle", 9.50, "Pasta"),
        ("Apfelstrudel", 5.50, "Desserts"),
        ("Melange Coffee", 4.00, "Drinks"),
    ],
    # 37 - Casablanca Couscous
    [
        ("Couscous with Lamb", 12.50, "Middle Eastern"),
        ("Pastilla", 10.00, "Middle Eastern"),
        ("Zaalouk Salad", 5.50, "Salads"),
        ("Moroccan Mint Tea", 2.50, "Drinks"),
        ("Sellou", 4.00, "Desserts"),
    ],
    # 38 - Prague Czech Brewery
    [
        ("Svíčková na Smetaně", 10.50, "Soup"),
        ("Vepřo Knedlo Zelo", 11.00, "BBQ"),
        ("Trdelník", 4.00, "Desserts"),
        ("Pilsner Urquell", 4.50, "Drinks"),
        ("Beer Cheese Plate", 7.00, "Snacks"),
    ],
    # 39 - Bali Buddha Bowl
    [
        ("Buddha Bowl", 10.00, "Healthy"),
        ("Nasi Campur", 9.00, "Rice Bowls"),
        ("Gado-Gado", 7.00, "Salads"),
        ("Avocado Smoothie", 4.50, "Drinks"),
        ("Banana Fritters", 4.00, "Desserts"),
    ],
    # 40 - Budapest Goulash
    [
        ("Goulash Soup", 8.50, "Soup"),
        ("Chicken Paprikash", 11.00, "Chicken"),
        ("Langos", 4.50, "Snacks"),
        ("Dobos Torte", 5.50, "Desserts"),
        ("Unicum", 5.00, "Drinks"),
    ],
    # 41 - Taipei Night Market
    [
        (" Beef Noodle Soup", 9.50, "Soup"),
        ("Bubble Milk Tea", 5.00, "Drinks"),
        ("Scallion Pancake", 4.50, "Snacks"),
        ("Popcorn Chicken", 6.00, "Chicken"),
        ("Pineapple Cake", 3.50, "Desserts"),
    ],
    # 42 - Oslo Fjord Kitchen
    [
        ("Grilled Salmon", 16.00, "Seafood"),
        ("Fårikål (Lamb & Cabbage)", 12.50, "Soup"),
        ("Rømmegrøt", 7.00, "Breakfast"),
        ("Lefse", 3.50, "Snacks"),
        ("Aquavit Tasting", 9.00, "Drinks"),
    ],
    # 43 - Beirut Mezze
    [
        ("Hummus Bowl", 6.50, "Middle Eastern"),
        ("Tabbouleh", 5.50, "Salads"),
        ("Kibbeh (3 pcs)", 8.00, "Middle Eastern"),
        ("Halva Plate", 5.00, "Desserts"),
        ("Arak Glass", 6.00, "Drinks"),
    ],
    # 44 - Scotland Haggis House
    [
        ("Haggis, Neeps & Tatties", 10.50, "Fast Food"),
        ("Cullen Skink", 7.00, "Soup"),
        ("Scotch Egg", 5.00, "Snacks"),
        ("Cranachan", 6.00, "Desserts"),
        ("Scotch Whisky", 8.00, "Drinks"),
    ],
    # 45 - Bangalore Dosa Express
    [
        ("Masala Dosa", 7.50, "Indian"),
        ("Idli Sambar (2 pcs)", 5.00, "Indian"),
        ("Rava Dosa", 7.00, "Indian"),
        ("Filter Coffee", 2.50, "Drinks"),
        ("Mysore Pak", 4.00, "Desserts"),
    ],
    # 46 - Helsinki Salmon Loft
    [
        ("Smoked Salmon Plate", 14.00, "Seafood"),
        ("Salmon Soup", 9.00, "Soup"),
        ("Karelian Pie", 4.50, "Snacks"),
        ("Fazer Chocolate Cake", 6.00, "Desserts"),
        ("Cloudberry Liqueur", 7.00, "Drinks"),
    ],
    # 47 - Tokyo Yakitori Lane
    [
        ("Yakitori Set (5 sticks)", 11.00, "BBQ"),
        ("Okonomiyaki", 9.50, "Fast Food"),
        ("Takoyaki (6 pcs)", 6.00, "Snacks"),
        ("Mochi Ice Cream", 4.50, "Desserts"),
        ("Sake Glass", 7.00, "Drinks"),
    ],
    # 48 - San Francisco Clam Chowder
    [
        ("Clam Chowder (Sourdough Bowl)", 11.00, "Soup"),
        ("Dungeness Crab Roll", 16.00, "Sandwiches"),
        ("Cioppino", 18.00, "Seafood"),
        ("Ghirardelli Sundae", 7.50, "Desserts"),
        ("Napa Valley Cabernet", 9.00, "Drinks"),
    ],
    # 49 - Bogotá Arepa House
    [
        ("Arepa de Queso", 5.50, "Fast Food"),
        ("Bandeja Paisa", 12.00, "Rice Bowls"),
        ("Ajiaco Soup", 8.00, "Soup"),
        ("Natilla", 4.00, "Desserts"),
        ("Colombian Coffee", 3.00, "Drinks"),
    ],
]


class Command(BaseCommand):
    help = "Create restaurants and menus for existing restaurant-owner users."

    def add_arguments(self, parser):
        parser.add_argument(
            "--restaurants",
            type=int,
            default=0,
            help="Number of restaurants to create (0 = all found restaurant owners).",
        )
        parser.add_argument(
            "--domain",
            type=str,
            default="foody.test",
            help="Email domain used in auth seed_users (default: foody.test).",
        )
        parser.add_argument(
            "--auth-url",
            type=str,
            default=None,
            help="Auth-service base URL (default: from AUTH_SERVICE_URL env / http://auth-service:5000).",
        )

    def handle(self, *args, **options):
        limit = options["restaurants"]
        domain = options["domain"].lstrip("@")
        auth_url = (
            options["auth_url"]
            or os.environ.get("AUTH_SERVICE_URL")
            or "http://auth-service:5000"
        )

        # ── Fetch restaurant owner users from auth-service ──────────────
        self.stdout.write(f"Fetching restaurant owners from {auth_url} ...")
        try:
            req = urllib.request.Request(
                f"{auth_url}/internal/users/restaurant-owners/"
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                body = json.loads(resp.read().decode())
        except Exception as exc:
            self.stdout.write(self.style.ERROR(f"Failed to fetch users: {exc}"))
            return

        owners = body.get("data", [])
        if not owners:
            self.stdout.write(
                self.style.WARNING(
                    "No restaurant-owner users found. Run `seed_users` first."
                )
            )
            return

        self.stdout.write(f"Found {len(owners)} restaurant owner(s) in auth-service.")

        if limit > 0:
            owners = owners[:limit]

        # ── Create restaurants & menus ──────────────────────────────────
        created_restaurants = 0
        skipped_restaurants = 0
        created_menus = 0

        for idx, owner in enumerate(owners):
            user_id = owner["id"]
            email = owner.get("email", "?")

            # Check if this user already owns a restaurant
            if Restaurant.objects.filter(user_id=user_id).exists():
                skipped_restaurants += 1
                self.stdout.write(
                    f"  SKIP  user#{user_id} ({email}) — already has a restaurant"
                )
                continue

            # Pick restaurant data (cycle if more owners than defined names)
            rest_data = RESTAURANTS[idx % len(RESTAURANTS)]
            restaurant = Restaurant.objects.create(
                name=rest_data["name"],
                address=rest_data["address"],
                phone=rest_data["phone"],
                user_id=user_id,
            )
            created_restaurants += 1
            self.stdout.write(
                self.style.SUCCESS(
                    f"  CREATED  restaurant#{restaurant.id} — {restaurant.name} (user#{user_id}, {email})"
                )
            )

            # Create menus for this restaurant
            menu_items = MENUS[idx % len(MENUS)]
            for menu_name, price, category_name in menu_items:
                cat = MenuCategory.objects.filter(name__iexact=category_name).first()
                Menu.objects.create(
                    name=menu_name,
                    price=price,
                    restaurant=restaurant,
                    category=cat,
                )
                created_menus += 1
                self.stdout.write(
                    f"    MENU  {menu_name} — ${price:.2f} [{category_name}]"
                )

        # ── Summary ─────────────────────────────────────────────────────
        self.stdout.write(
            self.style.SUCCESS(
                "\nDone. "
                f"restaurants: created={created_restaurants}, skipped={skipped_restaurants}, "
                f"menus created={created_menus}"
            )
        )
