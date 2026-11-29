-- =====================================================================
-- Konak: databaza e projektit hotel-blockchain (Supabase / PostgreSQL)
--
-- Si perdoret: Supabase > SQL Editor > New query > ngjite krejt > Run.
-- Krijon tabelat, rregullat, funksionet, RLS dhe te dhenat e hoteleve.
-- Rezervimet (bookings) nuk perfshihen, sepse kane te dhena personale.
--
-- Kolonat tar_id dhe tar_checksum i plotëson Edge Function "create-tar"
-- (Compellio TAR). Frontend-i e krahason checksum-in me blockchain-in
-- (Polygon) me ethers.js, shih frontend/src/tar.js.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Extensions (btree_gist per rregullin "pa rezervime te dyfishta")
-- ---------------------------------------------------------------------
create extension if not exists btree_gist;
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 2. Tabelat
-- ---------------------------------------------------------------------
create table public.bookings (
  id bigint generated always as identity not null,
  room_id bigint not null,
  hotel_id bigint not null,
  guest_name text not null,
  check_in date not null,
  tx_hash text,
  created_at timestamp with time zone default now(),
  check_out date not null,
  total_price numeric,
  user_id uuid default auth.uid(),
  guest_email text,
  guest_phone text,
  code text default substr(md5(((random())::text || (clock_timestamp())::text)), 1, 8),
  tar_id text,
  tar_checksum text,
  tar_receipt text
);

create table public.hotels (
  id bigint not null,
  name text not null,
  city text not null,
  stars integer not null,
  description text,
  amenities text[],
  image_url text
);

create table public.rooms (
  id bigint not null,
  hotel_id bigint,
  room_number integer not null,
  type text,
  capacity integer,
  price numeric not null,
  description text,
  image_url text
);


-- ---------------------------------------------------------------------
-- 3. Celesat primare, unik dhe rregullat
-- ---------------------------------------------------------------------
alter table public.bookings add constraint bookings_code_key UNIQUE (code);
alter table public.bookings add constraint bookings_pkey PRIMARY KEY (id);
alter table public.hotels add constraint hotels_pkey PRIMARY KEY (id);
alter table public.bookings add constraint no_overlap EXCLUDE USING gist (room_id WITH =, daterange(check_in, check_out) WITH &&);
alter table public.rooms add constraint rooms_pkey PRIMARY KEY (id);
alter table public.bookings add constraint valid_dates CHECK ((check_out > check_in));

-- ---------------------------------------------------------------------
-- 4. Lidhjet mes tabelave (foreign keys)
-- ---------------------------------------------------------------------
alter table public.bookings add constraint bookings_hotel_id_fkey FOREIGN KEY (hotel_id) REFERENCES hotels(id);
alter table public.bookings add constraint bookings_room_id_fkey FOREIGN KEY (room_id) REFERENCES rooms(id);
alter table public.bookings add constraint bookings_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.rooms add constraint rooms_hotel_id_fkey FOREIGN KEY (hotel_id) REFERENCES hotels(id);

-- ---------------------------------------------------------------------
-- 5. Funksionet (thirren nga frontend-i me supabase.rpc)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.taken_rooms(p_hotel bigint, p_in date, p_out date)
 RETURNS SETOF bigint
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select room_id from bookings
  where hotel_id = p_hotel and check_in < p_out and check_out > p_in;
$function$
;

CREATE OR REPLACE FUNCTION public.verify_booking(p_code text)
 RETURNS TABLE(guest text, hotel text, city text, room integer, room_type text, d_in date, d_out date, tar_id text, tar_checksum text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select b.guest_name, h.name, h.city, r.room_number, r.type,
         b.check_in::date, b.check_out::date,
         b.tar_id::text, b.tar_checksum::text
  from bookings b
  join rooms r on r.id = b.room_id
  join hotels h on h.id = b.hotel_id
  where b.code = lower(trim(p_code));
$function$
;


-- ---------------------------------------------------------------------
-- 6. Row Level Security
-- ---------------------------------------------------------------------
alter table public.bookings enable row level security;
alter table public.hotels enable row level security;
alter table public.rooms enable row level security;

-- ---------------------------------------------------------------------
-- 7. Policies: kush lexon dhe kush shkruan
-- ---------------------------------------------------------------------
create policy "lexim publik hotels" on public.hotels as PERMISSIVE for SELECT to public using (true);
create policy "lexim publik rooms" on public.rooms as PERMISSIVE for SELECT to public using (true);
create policy "lexo vetem tuajat" on public.bookings as PERMISSIVE for SELECT to authenticated using ((user_id = auth.uid()));
create policy "shto tuajat" on public.bookings as PERMISSIVE for INSERT to authenticated with check ((user_id = auth.uid()));

-- ---------------------------------------------------------------------
-- 8. Te dhenat: hotelet
-- ---------------------------------------------------------------------
insert into public.hotels overriding system value select * from json_populate_recordset(null::public.hotels, '[{"id":1,"name":"Dardania Suites","city":"Prishtinë","stars":5,"description":"Hotel modern në qendër të Prishtinës, afër Bulevardit Nënë Tereza.","amenities":["WiFi","Mëngjes","Parking","Spa"],"image_url":"https://i.pinimg.com/474x/7b/fe/2c/7bfe2c13f959d5eacb16d77ae6113792.jpg"}, 
 {"id":2,"name":"Hotel Lumbardhi","city":"Prizren","stars":4,"description":"Pamje nga Kalaja dhe lumi, në zemër të qytetit të vjetër.","amenities":["WiFi","Mëngjes","Restorant","Terrasë"],"image_url":"https://dynamic-media-cdn.tripadvisor.com/media/photo-o/2e/9b/1b/6e/street-view-of-the-horsefeathe.jpg?w=1200&h=-1&s=1"}, 
 {"id":3,"name":"Hotel Çabrati","city":"Gjakovë","stars":4,"description":"Pranë Çarshisë së Vjetër, me atmosferë tradicionale.","amenities":["WiFi","Mëngjes","Parking"],"image_url":"https://media-cdn.tripadvisor.com/media/photo-s/18/7f/51/28/photo0jpg.jpg"}, 
 {"id":4,"name":"Rugova Lodge","city":"Pejë","stars":3,"description":"Në hyrje të Rugovës, ideal për ecje dhe natyrë.","amenities":["WiFi","Kuzhinë","Parking","Oxhak"],"image_url":"https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTmPM-C7B4KbNitd-V0UNCvNtJ8zlQjKlmVdlsEUBf0SMGPqSPwXJ50jEM8&s=10"}, 
 {"id":5,"name":"Gjilani Park Hotel","city":"Gjilan","stars":3,"description":"Hotel i qetë pranë parkut të qytetit.","amenities":["WiFi","Mëngjes","Parking"],"image_url":"https://cdn.swoop.ge/ImagesStorage/2c1fc656-6de2-43b1-943a-849cbb136d3d.jpg"}, 
 {"id":6,"name":"Hotel Ibri","city":"Mitrovicë","stars":4,"description":"Pranë urës së Ibrit, me restorant dhe sallë konferencash.","amenities":["WiFi","Restorant","Parking","Sallë"],"image_url":"https://dynamic-media-cdn.tripadvisor.com/media/photo-o/30/93/ba/8e/exterior-view-of-gatlinburg.jpg?w=900&h=500&s=1"}, 
 {"id":7,"name":"Hotel Sirius","city":"Prishtinë","stars":4,"description":"Hotel modern në qendër të Prishtinës.","amenities":["WiFi","Mëngjes","Restorant","Parking"],"image_url":"https://www.pukadesign.com/contents/data/2017/01/01.jpg"}, 
 {"id":8,"name":"Hotel Dukagjini","city":"Pejë","stars":5,"description":"Hotel luksoz në qendër të Pejës.","amenities":["WiFi","Mëngjes","Restorant","Spa","Fitness"],"image_url":"https://upload.wikimedia.org/wikipedia/commons/6/6e/Hotel_Dukagjini%2C_in_the_center_of_Peja.jpg"}, 
 {"id":9,"name":"Prior Hotel","city":"Prizren","stars":4,"description":"Hotel elegant pranë qendrës historike të Prizrenit.","amenities":["WiFi","Mëngjes","Parking","Kopsht"],"image_url":"https://cf.bstatic.com/xdata/images/hotel/max1024x768/208836626.jpg?k=917e270f723107db80051b38c19ed3c0cbe6656ce656c2bed9384297d1c65f28&o="}, 
 {"id":10,"name":"Hotel Çarshia e Jupave","city":"Gjakovë","stars":4,"description":"Hotel tradicional pranë Çarshisë së Vjetër.","amenities":["WiFi","Mëngjes","Restorant","Parking"],"image_url":"https://dynamic-media-cdn.tripadvisor.com/media/photo-o/2a/73/41/c6/caption.jpg?h=1200&s=1&w=1200"}, 
 {"id":11,"name":"Mercure Prishtina City","city":"Prishtinë","stars":4,"description":"Hotel modern për mysafirë biznesi.","amenities":["WiFi","Mëngjes","Restorant","Fitness"],"image_url":"https://www.ahstatic.com/photos/b762_ho_00_p_1024x768.jpg"}, 
 {"id":12,"name":"Hotel Camp Karagaq","city":"Pejë","stars":3,"description":"Hotel në ambient të qetë pranë qendrës së Pejës.","amenities":["WiFi","Restorant","Parking","Lojëra"],"image_url":"https://images.trvl-media.com/lodging/22000000/21770000/21760700/21760668/781250ca.jpg?impolicy=resizecrop&ra=fill&rh=575&rw=575"}]');

-- ---------------------------------------------------------------------
-- 9. Te dhenat: dhomat
-- ---------------------------------------------------------------------
insert into public.rooms overriding system value select * from json_populate_recordset(null::public.rooms, '[{"id":1,"hotel_id":1,"room_number":101,"type":"Njëshe","capacity":1,"price":55,"description":"Dhomë komode për një person me tavolinë pune","image_url":"https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=600&q=80"}, 
 {"id":2,"hotel_id":1,"room_number":204,"type":"Dyshe","capacity":2,"price":85,"description":"Dhomë dyshe me pamje nga qyteti","image_url":"https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=600&q=80"}, 
 {"id":3,"hotel_id":1,"room_number":501,"type":"Suite","capacity":3,"price":150,"description":"Suite luksoze me ballkon dhe vaskë","image_url":"https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=600&q=80"}, 
 {"id":4,"hotel_id":2,"room_number":102,"type":"Njëshe","capacity":1,"price":40,"description":"Dhomë e qetë për një person","image_url":"https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=600&q=80"}, 
 {"id":5,"hotel_id":2,"room_number":205,"type":"Dyshe","capacity":2,"price":65,"description":"Dhomë dyshe me pamje nga Kalaja","image_url":"https://images.unsplash.com/photo-1595576508898-0ad5c879a061?auto=format&fit=crop&w=600&q=80"}, 
 {"id":6,"hotel_id":2,"room_number":301,"type":"Familjare","capacity":4,"price":100,"description":"Dhomë e madhe për familje","image_url":"https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=600&q=80"}, 
 {"id":7,"hotel_id":3,"room_number":101,"type":"Njëshe","capacity":1,"price":35,"description":"Dhomë e thjeshtë dhe e pastër","image_url":"https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=600&q=80"}, 
 {"id":8,"hotel_id":3,"room_number":202,"type":"Dyshe","capacity":2,"price":55,"description":"Dhomë dyshe me stil tradicional","image_url":"https://d2mtcik3uxkx71.cloudfront.net/ayreshotels.com-1077274721/cms/cache/v2/680bb7a1e2c37.jpg/1920x1080/fit/80/6c85d2df085f8b1d36e76a5a9cf369ac.jpg"}, 
 {"id":9,"hotel_id":3,"room_number":303,"type":"Familjare","capacity":4,"price":90,"description":"Dhomë familjare me dy shtretër","image_url":"https://d2mtcik3uxkx71.cloudfront.net/ayreshotels.com-1077274721/cms/cache/v2/680bb79289b81.jpg/1920x1080/fit/80/a05c44fe516e0466358a9e49d60f73b4.jpg"}, 
 {"id":10,"hotel_id":4,"room_number":1,"type":"Dyshe","capacity":2,"price":50,"description":"Kabinë druri me oxhak","image_url":"https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRVzs3CJlIlTMhR1dcIpCUhW9qRNUC41pzK-TjbNmD2P6_pMsTYCpjRGPgZ&s=10"}, 
 {"id":11,"hotel_id":4,"room_number":2,"type":"Familjare","capacity":4,"price":80,"description":"Kabinë e madhe për familje","image_url":"https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTbjSwrwpWW0vOpBZlQA4tFeZnPRA3emNYkR3MupZCyxo-fZcda99QTbHk&s=10"}, 
 {"id":12,"hotel_id":4,"room_number":3,"type":"Suite","capacity":3,"price":110,"description":"Suite me pamje nga malet","image_url":"https://www.theexcelsiorhotel.com.ph/wp-content/uploads/elementor/thumbs/Executive-One-bedroom-3-1-scaled-rjk3xbrqla691s2781f1fyxxi1g80xs55piiuk10wc.jpg"}, 
 {"id":13,"hotel_id":5,"room_number":110,"type":"Njëshe","capacity":1,"price":30,"description":"Dhomë ekonomike për një person","image_url":"https://ilovemanchester.com/wp-content/uploads/2019/05/Dakota-Classic-King-1.jpg"}, 
 {"id":14,"hotel_id":5,"room_number":210,"type":"Dyshe","capacity":2,"price":48,"description":"Dhomë dyshe me pamje nga parku","image_url":"https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRomq0vlhsVE8Gg4Tj0ZZrSuCX3hLtoggYYGEDKgA6XadF6ZS8kX1yB9Ms&s=10"}, 
 {"id":15,"hotel_id":5,"room_number":310,"type":"Familjare","capacity":4,"price":75,"description":"Dhomë familjare e gjerë","image_url":"https://images.trvl-media.com/lodging/42000000/41530000/41523200/41523183/647045eb.jpg?impolicy=fcrop&w=1200&h=800"}, 
 {"id":16,"hotel_id":6,"room_number":105,"type":"Njëshe","capacity":1,"price":38,"description":"Dhomë për udhëtarë biznesi","image_url":"https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ_If79h9OtqAXYZG9OW3zzZ2VlbxYerXNLuOowok3TbZumr8EWs9uz0dCi&s=10"}, 
 {"id":17,"hotel_id":6,"room_number":215,"type":"Dyshe","capacity":2,"price":60,"description":"Dhomë dyshe me pamje nga ura","image_url":"https://sani-prd-cdn.azureedge.net/media/rpziv1r3/sani-club-_-one-bedroom-bungalow-suite-private-pool-sea-view-bedroom_2880x1920.jpg?v=1dcb07ccb004ca0&format=jpg&quality=80"}, 
 {"id":18,"hotel_id":6,"room_number":320,"type":"Suite","capacity":3,"price":95,"description":"Suite me sallon të vogël","image_url":"https://cdn.webhotelier.net/photos/w=1920/stnicolas-cfm2b/L2198640.jpg"}, 
 {"id":19,"hotel_id":7,"room_number":101,"type":"Njëshe","capacity":1,"price":45,"description":"Dhomë moderne për një person me pamje nga qyteti","image_url":"https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=600&q=80"}, 
 {"id":20,"hotel_id":7,"room_number":205,"type":"Dyshe","capacity":2,"price":75,"description":"Dhomë dyshe komode me mobilim modern","image_url":"https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=600&q=80"}, 
 {"id":21,"hotel_id":7,"room_number":501,"type":"Suite","capacity":3,"price":130,"description":"Suite luksoze me sallon dhe pamje panoramike","image_url":"https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=600&q=80"}, 
 {"id":22,"hotel_id":8,"room_number":102,"type":"Njëshe","capacity":1,"price":50,"description":"Dhomë komode për një person me pamje nga natyra","image_url":"https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=600&q=80"}, 
 {"id":23,"hotel_id":8,"room_number":210,"type":"Dyshe","capacity":2,"price":90,"description":"Dhomë dyshe luksoze me ballkon","image_url":"https://images.unsplash.com/photo-1595576508898-0ad5c879a061?auto=format&fit=crop&w=600&q=80"}, 
 {"id":24,"hotel_id":8,"room_number":501,"type":"Suite","capacity":3,"price":160,"description":"Suite luksoze me oxhak dhe sallon","image_url":"https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=600&q=80"}, 
 {"id":25,"hotel_id":9,"room_number":103,"type":"Njëshe","capacity":1,"price":40,"description":"Dhomë e rehatshme për një person","image_url":"https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=600&q=80"}, 
 {"id":26,"hotel_id":9,"room_number":205,"type":"Dyshe","capacity":2,"price":65,"description":"Dhomë dyshe me pamje nga qyteti i vjetër","image_url":"https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=600&q=80"}, 
 {"id":27,"hotel_id":9,"room_number":302,"type":"Familjare","capacity":4,"price":95,"description":"Dhomë familjare me hapësirë të bollshme","image_url":"https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=600&q=80"}, 
 {"id":28,"hotel_id":10,"room_number":104,"type":"Njëshe","capacity":1,"price":35,"description":"Dhomë tradicionale për një person","image_url":"https://q-xx.bstatic.com/xdata/images/hotel/max500/511789495.jpg?k=d5a93f801ce78e00de6c0a752385ba8dc421044a82d8563cd2a2a3ea20616216&o="}, 
 {"id":29,"hotel_id":10,"room_number":208,"type":"Dyshe","capacity":2,"price":60,"description":"Dhomë dyshe me dekor tradicional","image_url":"https://images.trvl-media.com/lodging/49000000/48740000/48735800/48735788/fc2396fc.jpg?impolicy=resizecrop&rw=575&rh=575&ra=fill"}, 
 {"id":30,"hotel_id":10,"room_number":305,"type":"Familjare","capacity":4,"price":85,"description":"Dhomë familjare me dy shtretër","image_url":"https://cf.bstatic.com/xdata/images/hotel/max1024x768/511505737.jpg?k=f16636786dc90a2bab8714741a28eb872b5490358d7133fd43142455df520e4f&o="}, 
 {"id":31,"hotel_id":11,"room_number":110,"type":"Njëshe","capacity":1,"price":55,"description":"Dhomë moderne për udhëtarë biznesi","image_url":"https://cf.bstatic.com/xdata/images/hotel/max1024x768/781572662.jpg?k=4179012d5f10286a2c90820f059cc9d9b433e25247cc2b8b647ea559860e59a2&o="}, 
 {"id":32,"hotel_id":11,"room_number":220,"type":"Dyshe","capacity":2,"price":85,"description":"Dhomë dyshe elegante me pamje nga qyteti","image_url":"https://www.ahstatic.com/photos/b762_rotwb_01_p_1024x768.jpg"}, 
 {"id":33,"hotel_id":11,"room_number":505,"type":"Suite","capacity":3,"price":145,"description":"Suite luksoze me sallon dhe ballkon","image_url":"https://a.otcdn.com/imglib/hotelphotos/9/8/4653/hotel-mercure-prishtina-city-pristina-20231218014840807600.webp"}, 
 {"id":34,"hotel_id":12,"room_number":101,"type":"Njëshe","capacity":1,"price":35,"description":"Dhomë komode në ambient të qetë","image_url":"https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSG432iGpIqvaAhtCxKnfp06IHuW9EA8JquZjwvzG4X0v-bxqwPvbRskv4C&s=10"}, 
 {"id":35,"hotel_id":12,"room_number":215,"type":"Dyshe","capacity":2,"price":55,"description":"Dhomë dyshe me pamje nga kopshti","image_url":"https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ46NbgSkEbRZQ-IemU7uGZgvxTbM2ZqkkOfByJ9K_5y27-XidBYZHz-uGU&s=10"}, 
 {"id":36,"hotel_id":12,"room_number":320,"type":"Suite","capacity":3,"price":90,"description":"Suite e rehatshme me hapësirë për relaks","image_url":"https://cf.bstatic.com/xdata/images/hotel/max1024x768/348504679.jpg?k=933aeda71b5ff62ca6e742c74584cf36cd84345714365d0a4ff61ca934cd83a6&o="}]');

-- ---------------------------------------------------------------------
-- 10. Te drejtat per funksionet (recepsioni dhe faqja i thirrin)
-- ---------------------------------------------------------------------
grant execute on function public.taken_rooms(bigint, date, date) to anon, authenticated;
grant execute on function public.verify_booking(text) to anon, authenticated;
