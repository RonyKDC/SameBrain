// Bilingual content: Mind Meld categories, Shou Hayda?! cards, Lebanese areas.
'use strict';

// [English category, English words, Arabic category, Arabic words] - words in the same order.
const MELD = [
  ['A fruit', ['Apple', 'Banana', 'Mango', 'Orange', 'Strawberry', 'Grapes', 'Watermelon', 'Pineapple', 'Cherry', 'Peach', 'Lemon', 'Kiwi'],
    'فاكهة', ['تفاح', 'موز', 'منغا', 'ليمون حلو', 'فريز', 'عنب', 'بطيخ', 'أناناس', 'كرز', 'دراق', 'حامض', 'كيوي']],
  ['A colour', ['Red', 'Blue', 'Green', 'Yellow', 'Black', 'White', 'Purple', 'Orange', 'Pink', 'Grey', 'Brown', 'Gold'],
    'لون', ['أحمر', 'أزرق', 'أخضر', 'أصفر', 'أسود', 'أبيض', 'بنفسجي', 'ليموني', 'زهر', 'رمادي', 'بنّي', 'دهبي']],
  ['An animal at the zoo', ['Lion', 'Elephant', 'Giraffe', 'Monkey', 'Tiger', 'Zebra', 'Penguin', 'Bear', 'Hippo', 'Panda', 'Crocodile', 'Flamingo'],
    'حيوان بحديقة الحيوانات', ['أسد', 'فيل', 'زرافة', 'قرد', 'نمر', 'حمار وحشي', 'بطريق', 'دبّ', 'فرس النهر', 'باندا', 'تمساح', 'فلامنغو']],
  ['A Lebanese dish', ['Tabbouleh', 'Hummus', 'Falafel', 'Shawarma', 'Manakish', 'Kibbeh', 'Fattoush', 'Knafeh', 'Mloukhieh', 'Mujaddara', 'Baba ghanoush', 'Fatteh'],
    'أكلة لبنانية', ['تبولة', 'حمّص', 'فلافل', 'شاورما', 'منقوشة', 'كبّة', 'فتوش', 'كنافة', 'ملوخية', 'مجدّرة', 'بابا غنوج', 'فتّة']],
  ['A sport', ['Football', 'Basketball', 'Tennis', 'Swimming', 'Running', 'Volleyball', 'Boxing', 'Golf', 'Cycling', 'Skiing', 'Padel', 'Formula 1'],
    'رياضة', ['فوتبول', 'باسكت', 'تنس', 'سباحة', 'ركض', 'فولي', 'ملاكمة', 'غولف', 'بيسكلات', 'تزلّج', 'بادل', 'فورمولا ١']],
  ['A city', ['Paris', 'London', 'New York', 'Dubai', 'Beirut', 'Rome', 'Tokyo', 'Istanbul', 'Barcelona', 'Cairo', 'Amman', 'Los Angeles'],
    'مدينة', ['باريس', 'لندن', 'نيويورك', 'دبي', 'بيروت', 'روما', 'طوكيو', 'إسطنبول', 'برشلونة', 'القاهرة', 'عمّان', 'لوس أنجلس']],
  ['Something in the kitchen', ['Fridge', 'Oven', 'Knife', 'Spoon', 'Kettle', 'Pan', 'Plate', 'Microwave', 'Sink', 'Cup', 'Toaster', 'Blender'],
    'شي بالمطبخ', ['براد', 'فرن', 'سكين', 'معلقة', 'غلّاية', 'مقلاية', 'صحن', 'مايكرويف', 'مجلى', 'فنجان', 'محمصة', 'خلّاط']],
  ['A pizza topping', ['Cheese', 'Pepperoni', 'Mushrooms', 'Olives', 'Peppers', 'Onion', 'Pineapple', 'Ham', 'Tomato', 'Chicken', 'Corn', 'Tuna'],
    'شي عالبيتزا', ['جبنة', 'بيبروني', 'فطر', 'زيتون', 'فليفلة', 'بصل', 'أناناس', 'جامبون', 'بندورة', 'دجاج', 'ذرة', 'تونة']],
  ['Something at the beach', ['Sand', 'Sun', 'Waves', 'Umbrella', 'Towel', 'Ice cream', 'Shells', 'Sunscreen', 'Volleyball', 'Seagull', 'Sandcastle', 'Flip flops'],
    'شي عالبحر', ['رمل', 'شمس', 'موج', 'شمسية', 'منشفة', 'بوظة', 'صدف', 'كريم شمس', 'فولي', 'نورس', 'قصر رمل', 'شحاطة']],
  ['A job', ['Doctor', 'Teacher', 'Engineer', 'Chef', 'Pilot', 'Lawyer', 'Nurse', 'Police officer', 'Farmer', 'Artist', 'Driver', 'Programmer'],
    'شغلة', ['حكيم', 'أستاذ', 'مهندس', 'شيف', 'طيّار', 'محامي', 'ممرّض', 'شرطي', 'مزارع', 'فنّان', 'شوفير', 'مبرمج']],
  ['Something you take on holiday', ['Passport', 'Phone', 'Sunglasses', 'Charger', 'Camera', 'Swimsuit', 'Toothbrush', 'Book', 'Hat', 'Snacks', 'Headphones', 'Wallet'],
    'شي بتاخدو عالسفر', ['باسبور', 'تلفون', 'نضّارات شمس', 'شرجر', 'كاميرا', 'مايوه', 'فرشاية سنان', 'كتاب', 'برنيطة', 'تسالي', 'سمّاعات', 'جزدان']],
  ['A drink', ['Water', 'Coffee', 'Tea', 'Orange juice', 'Cola', 'Lemonade', 'Milk', 'Hot chocolate', 'Smoothie', 'Ayran', 'Jallab', 'Mint lemonade'],
    'مشروب', ['مي', 'قهوة', 'شاي', 'عصير ليمون حلو', 'كولا', 'ليموناضة', 'حليب', 'شوكولا سخنة', 'سموذي', 'عيران', 'جلّاب', 'ليموناضة بنعنع']],
  ['A musical instrument', ['Guitar', 'Piano', 'Drums', 'Violin', 'Flute', 'Oud', 'Trumpet', 'Saxophone', 'Harp', 'Darbuka', 'Cello', 'Harmonica'],
    'آلة موسيقية', ['غيتار', 'بيانو', 'درامز', 'كمنجة', 'ناي', 'عود', 'ترومبيت', 'ساكسفون', 'هارب', 'دربكّة', 'تشيلو', 'هارمونيكا']],
  ['Something with wheels', ['Car', 'Bicycle', 'Bus', 'Skateboard', 'Train', 'Truck', 'Motorbike', 'Scooter', 'Shopping cart', 'Wheelchair', 'Pram', 'Tractor'],
    'شي إلو دواليب', ['سيارة', 'بيسكلات', 'باص', 'سكايتبورد', 'تران', 'كميون', 'موتو', 'سكوتر', 'عربية سوبرماركت', 'كرسي متحرّك', 'عربية ولاد', 'تراكتور']],
  ['Something cold', ['Ice', 'Snow', 'Ice cream', 'Fridge', 'Winter', 'Penguin', 'Freezer', 'Iceberg', 'Cold drink', 'Polar bear', 'Mountain', 'Air conditioning'],
    'شي بارد', ['تلج', 'تلج عالجبل', 'بوظة', 'براد', 'شتوية', 'بطريق', 'فريزر', 'جبل جليد', 'مشروب بارد', 'دبّ قطبي', 'جبل', 'مكيّف']],
  ['A breakfast food', ['Eggs', 'Bread', 'Cheese', 'Labneh', 'Pancakes', 'Croissant', 'Cereal', 'Olives', 'Foul', 'Zaatar', 'Toast', 'Yoghurt'],
    'أكل ترويقة', ['بيض', 'خبز', 'جبنة', 'لبنة', 'بانكيك', 'كرواسان', 'سيريال', 'زيتون', 'فول', 'زعتر', 'توست', 'لبن']],
  ['Something in the sky', ['Sun', 'Moon', 'Clouds', 'Stars', 'Bird', 'Plane', 'Rainbow', 'Kite', 'Helicopter', 'Lightning', 'Balloon', 'Drone'],
    'شي بالسما', ['شمس', 'قمر', 'غيوم', 'نجوم', 'عصفور', 'طيارة', 'قوس قزح', 'طيّارة ورق', 'هليكوبتر', 'برق', 'بالون', 'درون']],
  ['A board or card game', ['Chess', 'Cards', 'Monopoly', 'Backgammon', 'Uno', 'Scrabble', 'Ludo', 'Dominoes', 'Tarneeb', 'Jenga', 'Checkers', 'Cluedo'],
    'لعبة ورق أو طاولة', ['شطرنج', 'ورق', 'مونوبولي', 'طاولة زهر', 'أونو', 'سكرابل', 'لودو', 'دومينو', 'طرنيب', 'جنغا', 'داما', 'كلودو']],
  ['Something at a wedding', ['Cake', 'Dress', 'Rings', 'Dancing', 'Flowers', 'Music', 'Photos', 'Dabke', 'Speeches', 'Fireworks', 'Champagne', 'Tears'],
    'شي بالعرس', ['قالب حلو', 'فستان', 'خواتم', 'رقص', 'ورد', 'موسيقى', 'صور', 'دبكة', 'خطابات', 'مفرقعات', 'شمبانيا', 'دموع']],
  ['A superpower', ['Flying', 'Invisibility', 'Teleporting', 'Super strength', 'Mind reading', 'Time travel', 'Healing', 'Super speed', 'X-ray vision', 'Talking to animals', 'Breathing underwater', 'Shape shifting'],
    'قوة خارقة', ['الطيران', 'الاختفاء', 'الانتقال الفوري', 'قوة خارقة', 'قراءة الأفكار', 'السفر بالزمن', 'الشفاء', 'سرعة خارقة', 'نظر بالأشعة', 'الحكي مع الحيوانات', 'التنفّس تحت المي', 'تغيير الشكل']],
  ['Something in your bag', ['Phone', 'Keys', 'Wallet', 'Tissues', 'Charger', 'Gum', 'Pen', 'Sunglasses', 'Water bottle', 'Headphones', 'Lip balm', 'Receipts'],
    'شي بشنطتك', ['تلفون', 'مفاتيح', 'جزدان', 'محارم', 'شرجر', 'علكة', 'قلم', 'نضّارات', 'قنينة مي', 'سمّاعات', 'زبدة شفايف', 'فواتير']],
  ['A planet or space thing', ['Earth', 'Mars', 'Moon', 'Sun', 'Jupiter', 'Saturn', 'Venus', 'Black hole', 'Comet', 'Galaxy', 'Asteroid', 'Neptune'],
    'شي بالفضاء', ['الأرض', 'المرّيخ', 'القمر', 'الشمس', 'المشتري', 'زحل', 'الزهرة', 'ثقب أسود', 'مذنّب', 'مجرّة', 'نيزك', 'نبتون']],
  ['Something scary', ['Spiders', 'Snakes', 'Heights', 'The dark', 'Clowns', 'Ghosts', 'Exams', 'Dentist', 'Sharks', 'Public speaking', 'Monday', 'Low battery'],
    'شي بيخوّف', ['عناكب', 'حيّات', 'العلو', 'العتمة', 'مهرّجين', 'أشباح', 'امتحانات', 'حكيم سنان', 'قروش', 'الحكي قدّام الناس', 'يوم الاتنين', 'بطارية خلصانة']],
  ['A dessert', ['Ice cream', 'Chocolate cake', 'Knafeh', 'Baklava', 'Cheesecake', 'Cookies', 'Tiramisu', 'Brownie', 'Muhallabieh', 'Donut', 'Crepe', 'Fruit salad'],
    'حلو', ['بوظة', 'قالب شوكولا', 'كنافة', 'بقلاوة', 'تشيزكيك', 'كوكيز', 'تيراميسو', 'براوني', 'مهلّبية', 'دونات', 'كريب', 'سلطة فواكه']],
  ['Something green', ['Grass', 'Tree', 'Frog', 'Leaf', 'Cucumber', 'Lime', 'Broccoli', 'Money', 'Traffic light', 'Avocado', 'Parsley', 'Cactus'],
    'شي أخضر', ['عشب', 'شجرة', 'ضفدع', 'ورقة شجر', 'خيار', 'ليم', 'بروكولي', 'دولار', 'إشارة سير', 'أفوكا', 'بقدونس', 'صبّار']],
  ['A place in Lebanon', ['Beirut', 'Byblos', 'Baalbek', 'Jounieh', 'Tripoli', 'Saida', 'Tyre', 'Batroun', 'Zahle', 'Faraya', 'Jeita', 'Cedars'],
    'مطرح بلبنان', ['بيروت', 'جبيل', 'بعلبك', 'جونية', 'طرابلس', 'صيدا', 'صور', 'البترون', 'زحلة', 'فاريا', 'جعيتا', 'الأرز']],
  ['Something you hear in traffic', ['Horn', 'Shouting', 'Radio', 'Siren', 'Motorbike', 'Street seller', 'Engine', 'Music', 'Phone call', 'Brakes', 'Whistle', 'Silence']
    , 'شي بتسمعو بالعجقة', ['زمّور', 'صريخ', 'راديو', 'زمّور إسعاف', 'موتو', 'بيّاع عالطريق', 'موتور', 'غناني', 'تلفون', 'فرام', 'صفّارة', 'هدوء']]
];

// Shou Hayda?! cards: [English, Arabic, category]
const CARD_CATS = {
  food: ['Food & drink', 'أكل وشرب'], places: ['Places', 'أماكن'], life: ['Daily life', 'الحياة اليومية'],
  say: ['Things we say', 'شي منقولو'], jobs: ['Jobs & people', 'شغلات وناس'], animals: ['Animals', 'حيوانات'], actions: ['Actions', 'أفعال']
};
const CARDS = [
  ['Manakish with cheese', 'منقوشة جبنة', 'food'], ['Shawarma sandwich', 'سندويشة شاورما', 'food'], ['Knafeh', 'كنافة', 'food'], ['Tabbouleh', 'تبولة', 'food'],
  ['Turkish coffee', 'قهوة تركية', 'food'], ['Arguilé', 'أرغيلة', 'food'], ['Corn on the cob', 'عرنوس ذرة', 'food'], ['Ka\'ak bread', 'كعكة', 'food'],
  ['Mezza table', 'سفرة مازة', 'food'], ['Barbecue on Sunday', 'مشاوي يوم الأحد', 'food'], ['Ice cream cone', 'كورنيه بوظة', 'food'], ['Popcorn', 'بوشار', 'food'],
  ['Mloukhieh', 'ملوخية', 'food'], ['Grape leaves', 'ورق عنب', 'food'], ['Fresh juice', 'عصير طازة', 'food'], ['Birthday cake', 'قالب عيد ميلاد', 'food'],
  ['Hot chocolate', 'شوكولا سخنة', 'food'], ['Pizza delivery', 'ديليفري بيتزا', 'food'], ['Lemonade', 'ليموناضة', 'food'], ['Bread oven', 'فرن', 'food'],
  ['Raouche rock', 'صخرة الروشة', 'places'], ['Jeita Grotto', 'مغارة جعيتا', 'places'], ['Byblos port', 'مرفأ جبيل', 'places'], ['Baalbek temples', 'قلعة بعلبك', 'places'],
  ['The Cedars', 'الأرز', 'places'], ['Beirut airport', 'مطار بيروت', 'places'], ['Ski slope', 'منحدر تزلّج', 'places'], ['Public beach', 'مسبح شعبي', 'places'],
  ['Corniche', 'الكورنيش', 'places'], ['Old souk', 'سوق قديم', 'places'], ['Teleferique', 'التلفريك', 'places'], ['Village square', 'ساحة الضيعة', 'places'],
  ['Shopping mall', 'مول', 'places'], ['Football stadium', 'ملعب فوتبول', 'places'], ['Hospital', 'مستشفى', 'places'], ['Cinema', 'سينما', 'places'],
  ['Traffic jam', 'عجقة سير', 'life'], ['Power cut', 'انقطاع كهربا', 'life'], ['Generator subscription', 'اشتراك موتور', 'life'], ['Waiting at the bank', 'الانتظار بالبنك', 'life'],
  ['Family WhatsApp group', 'غروب العيلة عالواتساب', 'life'], ['Sunday lunch', 'غدا الأحد', 'life'], ['Wedding zaffeh', 'زفّة عرس', 'life'], ['Dabke', 'دبكة', 'life'],
  ['Selfie', 'سلفي', 'life'], ['Voice note', 'فويس', 'life'], ['Video call with grandma', 'فيديو كول مع تيتا', 'life'], ['Parking in a tiny spot', 'باركينغ بمحل صغير', 'life'],
  ['Phone at 1%', 'تلفون عالـ١٪', 'life'], ['Snow day', 'نهار تلج', 'life'], ['Road trip', 'مشوار بالسيارة', 'life'], ['First day of school', 'أول يوم مدرسة', 'life'],
  ['Exam night', 'ليلة الامتحان', 'life'], ['Gym selfie', 'سلفي بالجيم', 'life'], ['Karaoke', 'كاريوكي', 'life'], ['Haircut gone wrong', 'قصّة شعر خربانة', 'life'],
  ['Yalla bye', 'يلّا باي', 'say'], ['Tfaddal', 'تفضّل', 'say'], ['Ya 3ammi', 'يا عمّي', 'say'], ['Shou ya man?', 'شو يا مان؟', 'say'],
  ['Mabrouk', 'مبروك', 'say'], ['Sahtein', 'صحتين', 'say'], ['Ya haram', 'يا حرام', 'say'], ['Khalas!', 'خلص!', 'say'],
  ['Inshallah', 'إن شاء الله', 'say'], ['Wallah?', 'والله؟', 'say'], ['Bukra', 'بكرا', 'say'], ['5 minutes and I\'m there', '٥ دقايق وبكون عندك', 'say'],
  ['Habibi', 'حبيبي', 'say'], ['Ya 3ein', 'يا عين', 'say'], ['Bonjourein', 'بونجورين', 'say'], ['Hi, kifak, ça va?', 'هاي كيفك سافا؟', 'say'],
  ['Taxi driver', 'شوفير تاكسي', 'jobs'], ['Hairdresser', 'مزيّن', 'jobs'], ['Wedding singer', 'مغنّي أعراس', 'jobs'], ['Dentist', 'حكيم سنان', 'jobs'],
  ['Delivery guy on a scooter', 'ديليفري عالموتو', 'jobs'], ['Fisherman', 'صيّاد سمك', 'jobs'], ['Baker', 'فرّان', 'jobs'], ['Football referee', 'حكم فوتبول', 'jobs'],
  ['News reader', 'مذيع أخبار', 'jobs'], ['Firefighter', 'إطفائي', 'jobs'], ['Teacher on the last day', 'أستاذ بآخر يوم', 'jobs'], ['Tour guide', 'دليل سياحي', 'jobs'],
  ['Grandma', 'تيتا', 'jobs'], ['Bride', 'عروس', 'jobs'], ['Influencer', 'مؤثّر', 'jobs'], ['Bodybuilder', 'لاعب كمال أجسام', 'jobs'],
  ['Cat on a car roof', 'بسّينة عسطح سيارة', 'animals'], ['Rooster at 5am', 'ديك الساعة ٥ الصبح', 'animals'], ['Goat', 'عنزة', 'animals'], ['Camel', 'جمل', 'animals'],
  ['Penguin', 'بطريق', 'animals'], ['Monkey', 'قرد', 'animals'], ['Snake', 'حيّة', 'animals'], ['Elephant', 'فيل', 'animals'],
  ['Kangaroo', 'كنغر', 'animals'], ['Mosquito at night', 'بعوضة بالليل', 'animals'], ['Donkey', 'حمار', 'animals'], ['Octopus', 'أخطبوط', 'animals'],
  ['Brushing teeth', 'تفريش سنان', 'actions'], ['Riding a horse', 'ركوب خيل', 'actions'], ['Swimming', 'سباحة', 'actions'], ['Skiing', 'تزلّج', 'actions'],
  ['Changing a tyre', 'تغيير دولاب', 'actions'], ['Ironing a shirt', 'كوي قميص', 'actions'], ['Taking a selfie', 'أخد سلفي', 'actions'], ['Bargaining', 'مفاصلة', 'actions'],
  ['Making coffee', 'تعمل قهوة', 'actions'], ['Playing backgammon', 'لعب طاولة زهر', 'actions'], ['Dancing at a wedding', 'رقص بعرس', 'actions'], ['Waking up late', 'تفيق متأخر', 'actions'],
  ['Losing your keys', 'تضيّع المفاتيح', 'actions'], ['Catching a fish', 'تصيد سمكة', 'actions'], ['Eating spicy food', 'تاكل أكل حار', 'actions'], ['Running for the bus', 'تركض ورا الباص', 'actions']
];
// How the card must be played. Each card gets one at random.
const MODES = {
  act: ['🎭', 'Act it', 'مثّلها', 'No talking, no sounds.', 'بلا حكي وبلا أصوات.'],
  say: ['🗣️', 'Describe it', 'إشرحها', 'Talk, but never say the words on the card.', 'إحكي، بس ما تقول الكلمات يلّي عالكرت.'],
  draw: ['✏️', 'Draw it', 'ارسمها', 'Draw on the screen. No letters or numbers.', 'ارسم عالشاشة. بلا أحرف وأرقام.'],
  one: ['☝️', 'One word', 'كلمة وحدة', 'Say only one word, as many times as you like.', 'قول كلمة وحدة بس، قدّ ما بدّك.']
};

// Lebanese areas for Area Wars, with an approximate centre to suggest one from the radar location.
const AREAS = {
  LB: [
    ['achrafieh', 'Achrafieh', 'الأشرفية', 33.888, 35.520], ['hamra', 'Hamra', 'الحمرا', 33.896, 35.482], ['marmikhael', 'Mar Mikhael & Gemmayzeh', 'مار مخايل والجميزة', 33.897, 35.519],
    ['verdun', 'Verdun', 'فردان', 33.886, 35.484], ['rasbeirut', 'Ras Beirut', 'راس بيروت', 33.900, 35.476], ['badaro', 'Badaro & Furn el Chebbak', 'بدارو وفرن الشباك', 33.871, 35.513],
    ['mazraa', 'Mazraa & Tariq el Jdideh', 'المزرعة والطريق الجديدة', 33.875, 35.497], ['dahieh', 'Dahieh', 'الضاحية', 33.853, 35.503], ['hazmieh', 'Hazmieh & Baabda', 'الحازمية وبعبدا', 33.848, 35.541],
    ['jdeideh', 'Jdeideh & Sin el Fil', 'الجديدة وسن الفيل', 33.887, 35.555], ['dbayeh', 'Dbayeh & Zalka', 'ضبية والزلقا', 33.925, 35.583], ['broummana', 'Broummana & Beit Mery', 'برمانا وبيت مري', 33.873, 35.615],
    ['jounieh', 'Jounieh & Kaslik', 'جونية والكسليك', 33.979, 35.616], ['jbeil', 'Jbeil', 'جبيل', 34.121, 35.648], ['batroun', 'Batroun', 'البترون', 34.255, 35.658],
    ['tripoli', 'Tripoli', 'طرابلس', 34.437, 35.849], ['koura', 'Koura & Chekka', 'الكورة وشكا', 34.310, 35.780], ['zgharta', 'Zgharta & Ehden', 'زغرتا وإهدن', 34.300, 35.900],
    ['bcharre', 'Bcharre', 'بشري', 34.251, 36.011], ['akkar', 'Akkar', 'عكار', 34.546, 36.080], ['faraya', 'Faraya & Kfardebian', 'فاريا وكفردبيان', 34.008, 35.826],
    ['aley', 'Aley & Bhamdoun', 'عاليه وبحمدون', 33.807, 35.597], ['chouf', 'Chouf', 'الشوف', 33.697, 35.580], ['khaldeh', 'Khaldeh & Damour', 'خلدة والدامور', 33.760, 35.470],
    ['saida', 'Saida', 'صيدا', 33.563, 35.371], ['tyre', 'Tyre', 'صور', 33.271, 35.196], ['nabatieh', 'Nabatieh', 'النبطية', 33.378, 35.484],
    ['marjayoun', 'Marjayoun & Hasbaya', 'مرجعيون وحاصبيا', 33.360, 35.592], ['zahle', 'Zahle', 'زحلة', 33.846, 35.902], ['chtaura', 'Chtaura & West Bekaa', 'شتورا والبقاع الغربي', 33.750, 35.800],
    ['baalbek', 'Baalbek', 'بعلبك', 34.006, 36.204], ['hermel', 'Hermel', 'الهرمل', 34.394, 36.385]
  ]
};

module.exports = { MELD, CARDS, CARD_CATS, MODES, AREAS };
