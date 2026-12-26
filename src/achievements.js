// Achievements: reachable goals with a pop-up when one is unlocked. Lifetime
// counters (jumps, double jumps, bounces, practice points, heroes used) are
// kept with them in storage.
import * as store from './storage.js';

export const ACH = [
  { id: 'start', icon: '👟', bg: ['Първи стъпки', 'Измини първите 10 m.'], en: ['First steps', 'Cover your first 10 m.'] },
  { id: 'z2', icon: '🏗️', bg: ['Нагоре', 'Стигни до зона 2.'], en: ['Going up', 'Reach zone 2.'] },
  { id: 'z3', icon: '🏙️', bg: ['Високо', 'Стигни до зона 3.'], en: ['High above', 'Reach zone 3.'] },
  { id: 'z4', icon: '☁️', bg: ['Над облаците', 'Стигни до зона 4.'], en: ['Above the clouds', 'Reach zone 4.'] },
  { id: 'z5', icon: '❄️', bg: ['Последната зона', 'Стигни до зона 5.'], en: ['The last zone', 'Reach zone 5.'] },
  { id: 'summit', icon: '🏆', bg: ['Върхът', 'Изкачи кулата до върха.'], en: ['The summit', 'Climb the tower to the top.'] },
  { id: 'hardcore', icon: '💀', bg: ['Без мрежа', 'Стигни до върха в режим „Хардкор“.'], en: ['No safety net', 'Reach the top in Hardcore.'] },
  { id: 'clean50', icon: '🦶', bg: ['Твърди крака', 'Измини 50 m, без да паднеш нито веднъж.'], en: ['Steady feet', 'Reach 50 m without a single fall.'] },
  { id: 'flawless', icon: '💎', bg: ['Безупречно', 'Стигни до върха, без да паднеш.'], en: ['Flawless', 'Reach the top without falling.'] },
  { id: 'sub15', icon: '⏱️', bg: ['Бърз катерач', 'Стигни до върха на кулата за по-малко от 60 минути.'], en: ['Quick climber', 'Reach the top of the tower in under 60 minutes.'] },
  { id: 'sub8', icon: '⚡', bg: ['Светкавица', 'Стигни до върха на кулата за по-малко от 35 минути.'], en: ['Lightning', 'Reach the top of the tower in under 35 minutes.'] },
  { id: 'ghost', icon: '👻', bg: ['Надбягай себе си', 'Стигни до целта по-бързо от призрака си.'], en: ['Outrun yourself', 'Reach the goal faster than your ghost.'] },
  { id: 'allcp', icon: '🚩', bg: ['Всички знамена', 'Вдигни всички знамена по пътя в едно изкачване.'], en: ['Every flag', 'Raise every flag on the way in one climb.'] },
  { id: 'freefall', icon: '🪂', bg: ['Свободно падане', 'Пропадни 30 m наведнъж.'], en: ['Free fall', 'Fall 30 m in one go.'] },
  { id: 'doubles', icon: '🌀', bg: ['Двоен майстор', 'Направи 200 двойни скока.'], en: ['Double master', 'Do 200 double jumps.'], goal: 200, stat: 'doubles' },
  { id: 'jumps', icon: '🦘', bg: ['Хиляда скока', 'Скочи 1000 пъти.'], en: ['A thousand jumps', 'Jump 1000 times.'], goal: 1000, stat: 'jumps' },
  { id: 'bounce', icon: '🟢', bg: ['Батут', 'Отскочи 25 пъти от пружиниращи платформи.'], en: ['Trampoline', 'Bounce 25 times off bounce pads.'], goal: 25, stat: 'bounces' },
  { id: 'heroes', icon: '👥', bg: ['Целият отбор', 'Изкачи се 10 m с всеки от 12-те героя.'], en: ['The whole team', 'Climb 10 m with each of the 12 heroes.'], goal: 12, stat: 'heroes' },
  { id: 'collector', icon: '✨', bg: ['Колекционер', 'Събери 20 бонуса.'], en: ['Collector', 'Pick up 20 power-ups.'], goal: 20, stat: 'pickups' },
  { id: 'practice', icon: '📍', bg: ['Упорит', 'Постави 10 свои точки в режим „Тренировка“.'], en: ['Persistent', 'Place 10 of your own points in Practice.'], goal: 10, stat: 'points' },
  // the river map
  { id: 'rv_start', icon: '🛶', bg: ['На вода', 'Измини 25 m по реката.'], en: ['Afloat', 'Travel 25 m along the river.'] },
  { id: 'rv_mill', icon: '⚙️', bg: ['Воденичарят', 'Мини над бента с воденичното колело.'], en: ['The miller', 'Ride the water wheel over the weir.'] },
  { id: 'rv_forest', icon: '🌲', bg: ['Горски пътеки', 'Стигни до наводнената гора.'], en: ['Forest paths', 'Reach the flooded forest.'] },
  { id: 'rv_falls', icon: '💦', bg: ['Зад водопада', 'Мини зад падащата вода.'], en: ['Behind the falls', 'Walk behind the falling water.'] },
  { id: 'rv_spring', icon: '🏞️', bg: ['Изворът', 'Стигни до извора на реката.'], en: ['The spring', 'Reach the spring of the river.'] },
  { id: 'rv_dry', icon: '🥾', bg: ['Сухи крака', 'Стигни до извора, без да паднеш във водата.'], en: ['Dry feet', 'Reach the spring without falling into the water.'] },
  { id: 'rv_fast', icon: '🐟', bg: ['Като пъстърва', 'Стигни до извора за по-малко от 75 минути.'], en: ['Like a trout', 'Reach the spring in under 75 minutes.'] },
  { id: 'rv_hard', icon: '🌊', bg: ['Срещу течението', 'Стигни до извора в режим „Хардкор“.'], en: ['Against the current', 'Reach the spring in Hardcore.'] },
  // the city
  { id: 'ct_start', icon: '🌳', bg: ['Разходка в парка', 'Измини 25 m в Града.'], en: ['A walk in the park', 'Cover 25 m in the City.'] },
  { id: 'ct_metro', icon: '🚇', bg: ['Внимание, вратите се затварят', 'Слез в метрото на Града.'], en: ['Mind the gap', 'Go down to the underground of the City.'] },
  { id: 'ct_throw', icon: '🏗️', bg: ['Полет без билет', 'Нека пружина или батут те изстреля в Града.'], en: ['No ticket needed', 'Let a spring or a trampoline throw you in the City.'] },
  { id: 'ct_lift', icon: '♨️', bg: ['Попътен вятър', 'Издигни се с топлия въздух от отдушник в Града.'], en: ['A second wind', 'Rise in the warm air of a vent in the City.'] },
  { id: 'ct_rope', icon: '🪢', bg: ['Градска джунгла', 'Залюлей се на въже в Града.'], en: ['Urban jungle', 'Swing on a rope in the City.'] },
  { id: 'ct_zip', icon: '🚁', bg: ['Доставка с дрон', 'Полети с дрон или по въжена линия в Града.'], en: ['Delivered by drone', 'Fly with a drone or down a wire in the City.'] },
  { id: 'ct_ride', icon: '🎫', bg: ['Редовен пътник', 'Качи се на вагонетка в Града.'], en: ['A regular passenger', 'Climb onto a wagon in the City.'] },
  { id: 'ct_roofs', icon: '🌆', bg: ['Над покривите', 'Стигни до покривите на Града.'], en: ['Over the rooftops', 'Reach the rooftops of the City.'] },
  { id: 'ct_top', icon: '🗝️', bg: ['Зенит', 'Стигни до златния ключ на върха на кулата Зенит в Града.'], en: ['Zenith', 'Reach the golden key on top of the Zenith tower in the City.'] },
  { id: 'ct_clean', icon: '🧤', bg: ['Сигурни стъпки', 'Премини Града, без да паднеш нито веднъж.'], en: ['Sure-footed', 'Finish the City without a single fall.'] },
  { id: 'ct_fast', icon: '🏍️', bg: ['Експресна пратка', 'Премини Града за по-малко от 50 минути.'], en: ['Express delivery', 'Finish the City in under 50 minutes.'] },
  { id: 'ct_all', icon: '🏅', bg: ['Почетен гражданин', 'Намери всички ключове от Града.'], en: ['Freedom of the city', 'Find all the keys to the City.'] },
  { id: 'ct_combo', icon: '🔥', bg: ['Зелена вълна', 'Направи комбо от 15 в Града.'], en: ['Green all the way', 'Make a combo of 15 in the City.'] },
  { id: 'ct_hard', icon: '🌌', bg: ['Нощен хардкор', 'Стигни до върха на Зенит в режим „Хардкор“.'], en: ['Night hardcore', 'Reach the top of Zenith in Hardcore.'] },
  // the sky road
  { id: 'sk_harbor', icon: '🎈', bg: ['Въздушният пристан', 'Стигни до въздушния пристан на Небесния път (200 m).'], en: ['The air harbour', 'Reach the air harbour on the Sky Road (200 m).'] },
  { id: 'sk_storm', icon: '⛈️', bg: ['През бурята', 'Излез над буреносния фронт (720 m).'], en: ['Through the storm', 'Climb out above the storm front (720 m).'] },
  { id: 'sk_top', icon: '🌍', bg: ['Ръбът на небето', 'Стигни до метеорологичния балон на 1240 m.'], en: ['Edge of the sky', 'Reach the weather balloon at 1240 m.'] },
  { id: 'sk_probes', icon: '📡', bg: ['Ловец на сонди', 'Намери всички изгубени метеорологични сонди.'], en: ['Probe hunter', 'Find all the lost weather probes.'] },
  // the giant's house
  { id: 'hs_living', icon: '🛋️', bg: ['През тавана', 'Изкачи се от кухнята до хола на Великанската къща.'], en: ['Through the ceiling', 'Climb from the kitchen to the living room of the Giant’s House.'] },
  { id: 'hs_attic', icon: '📦', bg: ['На тавана', 'Стигни до тавана на Великанската къща (600 m).'], en: ['Up in the attic', 'Reach the attic of the Giant’s House (600 m).'] },
  { id: 'hs_top', icon: '📡', bg: ['На антената', 'Стигни до върха на антената над комина.'], en: ['On the aerial', 'Reach the top of the aerial above the chimney.'] },
  { id: 'hs_clean', icon: '🧸', bg: ['Като перце', 'Изкачи Великанската къща, без да паднеш.'], en: ['Light as a feather', 'Climb the Giant’s House without falling.'] },
  { id: 'gy_cardio', icon: '🏃', bg: ['Загрявка', 'Изкачи се от свободните тежести до кардио залата на Залата на Титана.'], en: ['Warmed up', 'Climb from the free weights to the cardio hall of the Titan’s Gym.'] },
  { id: 'gy_fight', icon: '🥊', bg: ['На ринга', 'Стигни до бойната зала на Залата на Титана (600 m).'], en: ['In the ring', 'Reach the fight hall of the Titan’s Gym (600 m).'] },
  { id: 'gy_top', icon: '🏋️', bg: ['Златният дъмбел', 'Стигни до върха на златния дъмбел на покрива.'], en: ['The golden dumbbell', 'Reach the top of the golden dumbbell on the roof.'] },
  { id: 'gy_clean', icon: '💪', bg: ['Железен', 'Изкачи Залата на Титана, без да паднеш.'], en: ['Made of iron', 'Climb the Titan’s Gym without falling.'] },
  // the volcano
  { id: 'vo_lava', icon: '🌋', bg: ['Огнена земя', 'Излез от джунглата на лавовите полета на Вулкана.'], en: ['Land of fire', 'Climb out of the jungle onto the lava fields of the Volcano.'] },
  { id: 'vo_crater', icon: '🌫️', bg: ['Над ръба', 'Прекоси ръба на кратера (800 m).'], en: ['Over the rim', 'Cross the rim of the crater (800 m).'] },
  { id: 'vo_top', icon: '🔥', bg: ['Сърцето на вулкана', 'Стигни до върха на огнения шпил в кратера.'], en: ['Heart of the volcano', 'Reach the top of the fiery spine in the crater.'] },
  { id: 'vo_clean', icon: '🧯', bg: ['Огнеупорен', 'Изкачи Вулкана, без да паднеш и без да изгориш.'], en: ['Fireproof', 'Climb the Volcano without falling or burning.'] },
  { id: 'vo_crystals', icon: '💎', bg: ['Ловец на кристали', 'Намери всички огнени кристали на Вулкана.'], en: ['Crystal hunter', 'Find all the fire crystals on the Volcano.'] },
  // the jungle
  { id: 'jg_swing', icon: '🌿', bg: ['Цар на лианите', 'Залюлей се на лиана в Джунглата.'], en: ['Vine swinger', 'Swing on a liana in the Jungle.'] },
  { id: 'jg_zip', icon: '🎢', bg: ['По въжето', 'Спусни се по въже над Джунглата.'], en: ['Zip!', 'Ride a zip line over the Jungle.'] },
  { id: 'jg_monkey', icon: '🐒', bg: ['Маймунски полет', 'Нека маймуна те хвърли напред.'], en: ['Monkey mail', 'Let a monkey throw you on.'] },
  { id: 'jg_river', icon: '🐢', bg: ['Реката на животните', 'Стигни до реката на животните в Джунглата.'], en: ['River of animals', 'Reach the river of animals in the Jungle.'] },
  { id: 'jg_gorge', icon: '✨', bg: ['Светулките', 'Стигни до клисурата на светулките.'], en: ['Fireflies', 'Reach the firefly gorge.'] },
  { id: 'jg_top', icon: '🛕', bg: ['Изгубеният храм', 'Стигни до златния връх на изгубения храм.'], en: ['The lost temple', 'Reach the golden top of the lost temple.'] },
  { id: 'jg_clean', icon: '🍃', bg: ['Нито едно цопване', 'Прекоси Джунглата, без да паднеш.'], en: ['Not a splash', 'Cross the Jungle without a fall.'] },
  { id: 'jg_fast', icon: '⏱️', bg: ['Експедиция светкавица', 'Прекоси Джунглата за по-малко от 55 минути.'], en: ['Lightning expedition', 'Cross the Jungle in under 55 minutes.'] },
  { id: 'jg_idols', icon: '🗿', bg: ['Иманяр', 'Намери всички златни идоли в Джунглата.'], en: ['Treasure hunter', 'Find all the golden idols in the Jungle.'] },
  { id: 'jg_combo', icon: '🔥', bg: ['Неудържим', 'Направи комбо от 15 в Джунглата.'], en: ['Unstoppable', 'Make a combo of 15 in the Jungle.'] },
  { id: 'jg_vines', icon: '🦜', bg: ['Живот по лианите', 'Хвани лиана 100 пъти.'], en: ['Life on the vines', 'Catch a liana 100 times.'], goal: 100, stat: 'swings' },
  // the town
  { id: 'tw_rope', icon: '🪢', bg: ['Над мъглата', 'Залюлей се на въже над мъглата в Градчето.'], en: ['Above the fog', 'Swing on a rope above the fog in the Town.'] },
  { id: 'tw_zip', icon: '🚡', bg: ['През нощта', 'Спусни се по въже над покривите на Градчето.'], en: ['Through the night', 'Ride a zip line over the roofs of the Town.'] },
  { id: 'tw_cemetery', icon: '🪦', bg: ['Не поглеждай назад', 'Стигни до гробището на Градчето.'], en: ['Don’t look back', 'Reach the cemetery of the Town.'] },
  { id: 'tw_mill', icon: '🪚', bg: ['Изоставената дъскорезница', 'Излез от дълбоката гора при старата дъскорезница.'], en: ['The old sawmill', 'Get out of the deep forest to the old sawmill.'] },
  { id: 'tw_top', icon: '🌅', bg: ['Зазоряване', 'Стигни до радиомачтата на разсъмване.'], en: ['Daybreak', 'Reach the radio mast at dawn.'] },
  { id: 'tw_clean', icon: '🌫️', bg: ['Мъглата не те докосна', 'Прекоси Градчето, без да паднеш.'], en: ['Untouched by the fog', 'Cross the Town without a fall.'] },
  { id: 'tw_keys', icon: '🗝️', bg: ['Ключарят', 'Намери всички стари ключове в Градчето.'], en: ['The keeper of keys', 'Find all the old keys in the Town.'] },
  { id: 'tw_combo', icon: '🔥', bg: ['Без страх', 'Направи комбо от 15 в Градчето.'], en: ['Fearless', 'Make a combo of 15 in the Town.'] },
  // the island
  { id: 'mk_in', icon: '🛒', bg: ['Само за едно нещо', 'Прекоси паркинга и влез в Супермаркета.'], en: ['Just one thing', 'Cross the car park and enter the Supermarket.'] },
  { id: 'mk_throw', icon: '🍞', bg: ['Изскочил като препечена филия', 'Нека подложка те изстреля в Супермаркета.'], en: ['Out like toast', 'Let a pad throw you in the Supermarket.'] },
  { id: 'mk_lift', icon: '🫧', bg: ['С мехурчетата нагоре', 'Издигни се с топъл въздух или мехурчета в Супермаркета.'], en: ['Up with the bubbles', 'Rise on warm air or bubbles in the Supermarket.'] },
  { id: 'mk_rope', icon: '🌶️', bg: ['Връзка чушки', 'Залюлей се на висящ наниз в Супермаркета.'], en: ['A string of peppers', 'Swing on a hanging string in the Supermarket.'] },
  { id: 'mk_zip', icon: '🚠', bg: ['Експресна доставка', 'Спусни се по въжена линия в Супермаркета.'], en: ['Express delivery', 'Ride a zip line in the Supermarket.'] },
  { id: 'mk_half', icon: '🧃', bg: ['Жажда по средата', 'Стигни до напитките в Супермаркета.'], en: ['Thirsty halfway', 'Reach the drinks of the Supermarket.'] },
  { id: 'mk_tills', icon: '🧾', bg: ['Без опашка', 'Стигни до касите на Супермаркета.'], en: ['No queue', 'Reach the tills of the Supermarket.'] },
  { id: 'mk_roof', icon: '🌇', bg: ['През служебния вход', 'Излез на покрива на Супермаркета.'], en: ['Staff only', 'Come out on the roof of the Supermarket.'] },
  { id: 'mk_top', icon: '🏪', bg: ['Пълна количка', 'Стигни до златната количка на Супермаркета.'], en: ['A full trolley', 'Reach the golden trolley of the Supermarket.'] },
  { id: 'mk_clean', icon: '🧼', bg: ['Чист под', 'Премини Супермаркета, без да паднеш нито веднъж.'], en: ['A clean floor', 'Finish the Supermarket without a single fall.'] },
  { id: 'mk_fast', icon: '⏱️', bg: ['Пет минути до затваряне', 'Премини Супермаркета за по-малко от 50 минути.'], en: ['Five minutes to closing', 'Finish the Supermarket in under 50 minutes.'] },
  { id: 'mk_tokens', icon: '🪙', bg: ['Жетон за всяка количка', 'Намери всички златни жетони в Супермаркета.'], en: ['A token for every trolley', 'Find all the golden tokens in the Supermarket.'] },
  { id: 'mk_combo', icon: '🔥', bg: ['Комбо меню', 'Направи комбо от 15 в Супермаркета.'], en: ['Combo meal', 'Make a combo of 15 in the Supermarket.'] },
  // the space station
  { id: 'st_in', icon: '👩‍🚀', bg: ['Добре дошъл на борда', 'Мини през шлюза на хангара и стигни до Жилищния модул на Космическата станция.'], en: ['Welcome aboard', 'Go through the airlock of the hangar and reach the Living Quarters of the Space Station.'] },
  { id: 'st_throw', icon: '🧨', bg: ['Три, две, едно', 'Нека катапулт или пружина те изстреля на Космическата станция.'], en: ['Three, two, one', 'Let a catapult or a spring throw you on the Space Station.'] },
  { id: 'st_lift', icon: '🛸', bg: ['Отвлечен нагоре', 'Издигни се в гравитационен лъч на Космическата станция.'], en: ['Beam me up', 'Rise in a gravity beam on the Space Station.'] },
  { id: 'st_rope', icon: '🔌', bg: ['Здрава връзка', 'Залюлей се на кабел на Космическата станция.'], en: ['A good connection', 'Swing on a cable on the Space Station.'] },
  { id: 'st_zip', icon: '🛰️', bg: ['Дрон за един', 'Полети с дрон или по въжена линия на Космическата станция.'], en: ['A drone for one', 'Fly with a drone or down a wire on the Space Station.'] },
  { id: 'st_ride', icon: '🚝', bg: ['Моля, пазете се от вратите', 'Качи се на мотриса на Космическата станция.'], en: ['Mind the doors', 'Climb onto a rail car on the Space Station.'] },
  { id: 'st_half', icon: '🌌', bg: ['Разходка сред звездите', 'Прекоси открития космос и стигни до Роботния цех на Космическата станция.'], en: ['A walk among the stars', 'Cross open space and reach the Robot Works of the Space Station.'] },
  { id: 'st_splash', icon: '☢️', bg: ['Топло посрещане', 'Стигни до Реактора на Космическата станция.'], en: ['A warm welcome', 'Reach the Reactor of the Space Station.'] },
  { id: 'st_last', icon: '📡', bg: ['Последната антена', 'Стигни до мачтата със Звездната врата на Космическата станция.'], en: ['The last aerial', 'Reach the mast with the Star Gate on the Space Station.'] },
  { id: 'st_top', icon: '🌠', bg: ['Отвъд небето', 'Стигни до Звездната врата на Космическата станция.'], en: ['Beyond the sky', 'Reach the Star Gate of the Space Station.'] },
  { id: 'st_clean', icon: '🧤', bg: ['Сигурни ръкавици', 'Премини Космическата станция, без да паднеш нито веднъж.'], en: ['A safe pair of gloves', 'Finish the Space Station without a single fall.'] },
  { id: 'st_fast', icon: '☄️', bg: ['Първа космическа скорост', 'Премини Космическата станция за по-малко от 50 минути.'], en: ['Escape velocity', 'Finish the Space Station in under 50 minutes.'] },
  { id: 'st_all', icon: '🔋', bg: ['Пълен заряд', 'Намери всички енергийни клетки на Космическата станция.'], en: ['Fully charged', 'Find all the energy cells on the Space Station.'] },
  { id: 'st_combo', icon: '⚡', bg: ['Верижна реакция', 'Направи комбо от 15 на Космическата станция.'], en: ['Chain reaction', 'Make a combo of 15 on the Space Station.'] },
  // the night fair
  { id: 'fa_in', icon: '🎟️', bg: ['Билетът е проверен', 'Влез в Нощния лунапарк и стигни до захарния памук.'], en: ['Ticket, please', 'Walk into the Night Fair and reach the candyfloss.'] },
  { id: 'fa_throw', icon: '🎪', bg: ['Човекът снаряд', 'Нека топ или пружина те изстреля в Нощния лунапарк.'], en: ['Human cannonball', 'Let a cannon or a spring throw you in the Night Fair.'] },
  { id: 'fa_lift', icon: '🎊', bg: ['Вихър от конфети', 'Издигни се в прожектор с конфети в Нощния лунапарк.'], en: ['A whirl of confetti', 'Rise in a beam of confetti in the Night Fair.'] },
  { id: 'fa_rope', icon: '🤹', bg: ['Въздушен акробат', 'Залюлей се на въже в Нощния лунапарк.'], en: ['Trapeze artist', 'Swing on a rope in the Night Fair.'] },
  { id: 'fa_zip', icon: '🎈', bg: ['Отнесен от балони', 'Полети с дръжката на балоните или по въжена линия в Нощния лунапарк.'], en: ['Carried away', 'Fly with a bunch of balloons or down a wire in the Night Fair.'] },
  { id: 'fa_half', icon: '👻', bg: ['Не ме е страх', 'Стигни до Кривата къща в Нощния лунапарк.'], en: ['Not scared at all', 'Reach the Crooked House in the Night Fair.'] },
  { id: 'fa_splash', icon: '💦', bg: ['Мокър до кости', 'Стигни до Голямото влакче в Нощния лунапарк.'], en: ['Soaked to the skin', 'Reach the Great Coaster in the Night Fair.'] },
  { id: 'fa_last', icon: '🎡', bg: ['Колелото се върти', 'Стигни до Виенското колело в Нощния лунапарк.'], en: ['Round and round', 'Reach the Great Wheel in the Night Fair.'] },
  { id: 'fa_top', icon: '🎆', bg: ['Вечерта на годината', 'Стигни до златния билет на Нощния лунапарк.'], en: ['The night of the year', 'Reach the golden ticket of the Night Fair.'] },
  { id: 'fa_clean', icon: '🍭', bg: ['Без петно от захарен памук', 'Премини Нощния лунапарк, без да паднеш нито веднъж.'], en: ['Not a sticky finger', 'Finish the Night Fair without a single fall.'] },
  { id: 'fa_fast', icon: '⏱️', bg: ['Преди да угаснат лампите', 'Премини Нощния лунапарк за по-малко от 50 минути.'], en: ['Before the lights go out', 'Finish the Night Fair in under 50 minutes.'] },
  { id: 'fa_all', icon: '🎫', bg: ['Билет за всичко', 'Намери всички златни билети в Нощния лунапарк.'], en: ['A ticket for every ride', 'Find all the golden tickets in the Night Fair.'] },
  { id: 'fa_combo', icon: '🔥', bg: ['Главната награда', 'Направи комбо от 15 в Нощния лунапарк.'], en: ['The top prize', 'Make a combo of 15 in the Night Fair.'] },
  { id: 'fa_ride', icon: '🎢', bg: ['С ръце нагоре', 'Качи се в количка на влакче в Нощния лунапарк.'], en: ['Hands up!', 'Climb into a coaster car in the Night Fair.'] },
  // the living book
  { id: 'bk_in', icon: '📖', bg: ['Имало едно време', 'Изкачи се от бюрото в Живата книга.'], en: ['Once upon a time', 'Climb from the desk into the Living Book.'] },
  { id: 'bk_throw', icon: '🍄', bg: ['Подскок на страницата', 'Нека подложка те изстреля в Живата книга.'], en: ['A leap on the page', 'Let a pad throw you in the Living Book.'] },
  { id: 'bk_lift', icon: '🍃', bg: ['Вихрушка от листа', 'Издигни се с вихрушка в Живата книга.'], en: ['A whirl of leaves', 'Rise in a whirl in the Living Book.'] },
  { id: 'bk_rope', icon: '🎀', bg: ['Докъдето стигнах', 'Залюлей се на панделка в Живата книга.'], en: ['Bookmarked', 'Swing on a ribbon in the Living Book.'] },
  { id: 'bk_zip', icon: '✈️', bg: ['Хартиен пилот', 'Полети с хартиено самолетче в Живата книга.'], en: ['Paper pilot', 'Fly with a paper plane in the Living Book.'] },
  { id: 'bk_ink', icon: '🖋️', bg: ['Черно на бяло', 'Стигни до Черно-белия град в Живата книга.'], en: ['In black and white', 'Reach the Town of Ink in the Living Book.'] },
  { id: 'bk_half', icon: '💥', bg: ['БУМ!', 'Стигни до Комикса в Живата книга.'], en: ['BOOM!', 'Reach the Comic in the Living Book.'] },
  { id: 'bk_space', icon: '🪐', bg: ['Лек като хартия', 'Стигни до Космоса в Живата книга.'], en: ['Light as paper', 'Reach Outer Space in the Living Book.'] },
  { id: 'bk_last', icon: '🔖', bg: ['Само още една страница', 'Стигни до последната глава на Живата книга.'], en: ['Just one more page', 'Reach the last chapter of the Living Book.'] },
  { id: 'bk_top', icon: '🪶', bg: ['Край?', 'Стигни до златното перо на Живата книга.'], en: ['The end?', 'Reach the golden quill of the Living Book.'] },
  { id: 'bk_clean', icon: '📜', bg: ['Без нито едно петно', 'Премини Живата книга, без да паднеш нито веднъж.'], en: ['Not a single blot', 'Finish the Living Book without a single fall.'] },
  { id: 'bk_fast', icon: '⏳', bg: ['На един дъх', 'Премини Живата книга за по-малко от 50 минути.'], en: ['In one sitting', 'Finish the Living Book in under 50 minutes.'] },
  { id: 'bk_letters', icon: '🔤', bg: ['Тайната на буквите', 'Намери всички изгубени букви в Живата книга.'], en: ['What the letters say', 'Find all the lost letters in the Living Book.'] },
  { id: 'bk_combo', icon: '🔥', bg: ['Скорочетец', 'Направи комбо от 15 в Живата книга.'], en: ['Speed reader', 'Make a combo of 15 in the Living Book.'] },
  { id: 'pk_whale', icon: '🐋', bg: ['Приятел от дълбокото', 'Нека китът те изстреля напред край Острова.'], en: ['A friend from the deep', 'Let the whale throw you on, off the Island.'] },
  { id: 'pk_beach', icon: '🏖️', bg: ['Пясък в обувките', 'Стигни до плажа и продължи към ливадите на Острова.'], en: ['Sand in your shoes', 'Cross the beach to the meadows of the Island.'] },
  { id: 'pk_rope', icon: '🪢', bg: ['Над реката', 'Залюлей се на въже на Острова.'], en: ['Over the river', 'Swing on a rope on the Island.'] },
  { id: 'pk_zip', icon: '🚠', bg: ['Най-краткият път', 'Спусни се по въжена линия на Острова.'], en: ['The short way', 'Ride a zip line on the Island.'] },
  { id: 'pk_gorge', icon: '🏞️', bg: ['Сред водопадите', 'Премини ждрелото с водопадите.'], en: ['Among the falls', 'Climb through the gorge of waterfalls.'] },
  { id: 'pk_vapour', icon: '♨️', bg: ['Лек като пара', 'Издигни се в стълб пара.'], en: ['Light as vapour', 'Rise in a column of vapour.'] },
  { id: 'pk_goat', icon: '🐐', bg: ['Планинска поща', 'Нека планинска коза те бутне напред.'], en: ['Mountain mail', 'Let a mountain goat butt you on.'] },
  { id: 'pk_clouds', icon: '☁️', bg: ['Глава в облаците', 'Премини планината и стъпи на облаците.'], en: ['Head in the clouds', 'Cross the mountain and step onto the clouds.'] },
  { id: 'pk_top', icon: '🏔️', bg: ['От морето до върха', 'Стигни до извора на снежния връх на Острова.'], en: ['Sea to summit', 'Reach the spring on the snowy summit of the Island.'] },
  { id: 'pk_clean', icon: '👟', bg: ['Сухи обувки', 'Изкачи Острова, без да паднеш и без да се намокриш.'], en: ['Dry shoes', 'Climb the Island without a fall and without getting wet.'] },
  { id: 'pk_fast', icon: '⏱️', bg: ['Бърз като планински поток', 'Изкачи Острова за по-малко от 60 минути.'], en: ['Quick as a stream', 'Climb the Island in under 60 minutes.'] },
  { id: 'pk_drops', icon: '💧', bg: ['Кръговрат на водата', 'Намери всички водни капки на Острова.'], en: ['The water’s round', 'Find all the drops of water on the Island.'] },
  { id: 'pk_combo', icon: '🔥', bg: ['Без почивка', 'Направи комбо от 15 на Острова.'], en: ['No rest', 'Make a combo of 15 on the Island.'] },
  // the Mountain of Days (src/daily/)
  { id: 'dy_7', icon: '📅', bg: ['Една седмица', 'Изкачи 7 стъпала от Планината на дните.'], en: ['One week', 'Climb 7 steps of the Mountain of Days.'] },
  { id: 'dy_28', icon: '⛰️', bg: ['Върхът на дните', 'Стигни върха на Планината на дните.'], en: ['Top of the days', 'Reach the top of the Mountain of Days.'] },
  { id: 'dy_full', icon: '💯', bg: ['Пълен ден', 'Изпълни шестте цели за един ден.'], en: ['A full day', 'Reach all six goals in one day.'] },
  { id: 'dy_t10', icon: '🎯', bg: ['Имам задача', 'Изпълни 10 задачи на деня.'], en: ['On a mission', 'Do 10 tasks of the day.'] },
  // multiplayer
  { id: 'mp_play', icon: '🤝', bg: ['Не си сам', 'Изиграй игра в мултиплеър с поне един приятел.'], en: ['Not alone', 'Play a multiplayer run with at least one friend.'] },
  { id: 'mp_win', icon: '🥇', bg: ['Пръв на върха', 'Спечели състезание срещу приятели.'], en: ['First to the top', 'Win a race against friends.'] },
  { id: 'mp_team', icon: '🫂', bg: ['Отборна работа', 'Стигнете целият отбор до върха в режим „Заедно“.'], en: ['Teamwork', 'Get the whole team to the top in Together mode.'] },
  { id: 'mp_catch', icon: '✋', bg: ['Подай ръка', 'Хвани приятел за ръката 5 пъти.'], en: ['A helping hand', 'Catch a friend’s hand 5 times.'], goal: 5, stat: 'mpcatch' },
  { id: 'mp_hits', icon: '🎯', bg: ['Точен мерник', 'Удари приятели с атаки 15 пъти.'], en: ['Sharp aim', 'Hit friends with attacks 15 times.'], goal: 15, stat: 'mphits' },
  { id: 'mp_rope', icon: '🪢', bg: ['Свързани', 'Стигнете до върха с целия отбор в режим „Въже“.'], en: ['Tied together', 'Get the whole team to the top in Roped mode.'] },
  { id: 'mp_rescue', icon: '🛟', bg: ['Спасител', 'Спаси паднал приятел в режим „Заедно“ 3 пъти.'], en: ['Lifeguard', 'Save a fallen friend in Together mode 3 times.'], goal: 3, stat: 'mprescue' },
  { id: 'mp_hand', icon: '🚩', bg: ['Добро сърце', 'Дай знамето си на приятел зад теб 3 пъти.'], en: ['Kind heart', 'Give your flag to a friend behind you 3 times.'], goal: 3, stat: 'mphand' },
  { id: 'mp_tag', icon: '🏷️', bg: ['Неуловим', 'Спечели гоненица срещу приятели.'], en: ['Untouchable', 'Win a game of tag against friends.'] },
];

export class Achievements {
  constructor(onUnlock) {
    const s = store.load('ach', null) || {};
    this.done = s.done || {};
    this.stats = Object.assign({ jumps: 0, doubles: 0, bounces: 0, points: 0, heroes: [] }, s.stats || {});
    if (!Array.isArray(this.stats.heroes)) this.stats.heroes = [];
    this.onUnlock = onUnlock;
    this.dirty = false;
  }
  save() { store.save('ach', { done: this.done, stats: this.stats }); this.dirty = false; }
  /** read again (the account brought more from the cloud) */
  reload() {
    const s = store.load('ach', null) || {};
    this.done = s.done || {};
    this.stats = Object.assign({ jumps: 0, doubles: 0, bounces: 0, points: 0, heroes: [] }, s.stats || {});
    if (!Array.isArray(this.stats.heroes)) this.stats.heroes = [];
    this.dirty = false;
  }
  has(id) { return !!this.done[id]; }
  count() { return Object.keys(this.done).filter((k) => ACH.some((a) => a.id === k)).length; }
  unlock(id) {
    if (this.done[id] || !ACH.some((a) => a.id === id)) return;
    this.done[id] = Date.now();
    this.save();
    if (this.onUnlock) this.onUnlock(ACH.find((a) => a.id === id));
  }
  value(a) { const v = this.stats[a.stat]; return Array.isArray(v) ? v.length : v || 0; }
  add(stat, n = 1) {
    this.stats[stat] = (this.stats[stat] || 0) + n;
    this.dirty = true;
    for (const a of ACH) if (a.stat === stat && this.value(a) >= a.goal) this.unlock(a.id);
  }
  /** a best kept (the longest series): only up */
  best(stat, n) {
    if (!(n > (this.stats[stat] || 0))) return;
    this.stats[stat] = n;
    this.dirty = true;
  }
  heroUsed(id) {
    if (this.stats.heroes.includes(id)) return;
    this.stats.heroes.push(id);
    this.dirty = true;
    const a = ACH.find((x) => x.id === 'heroes');
    if (this.value(a) >= a.goal) this.unlock('heroes');
  }
}
