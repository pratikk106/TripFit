create table public.destination (
 id integer primary key, name text unique not null, category text not null,
 hours integer not null, bus integer not null, cab integer not null, room integer not null, food integer not null
);
create table public.attraction (
 id integer primary key, destination_id integer not null references public.destination(id),
 name text not null, zone text not null, duration integer not null, fee integer not null, opens integer not null, closes integer not null
);
create index attraction_destination on public.attraction(destination_id);
create table public.trips (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 saved boolean not null default false,
 plan jsonb not null check(jsonb_typeof(plan)='object' and octet_length(plan::text)<100000)
);
create index trips_owner_date on public.trips(user_id,created_at desc);
alter table public.destination enable row level security;
alter table public.attraction enable row level security;
alter table public.trips enable row level security;
revoke all on public.destination, public.attraction, public.trips from public,anon,authenticated;
grant select on public.destination,public.attraction to anon,authenticated;
create policy catalogue on public.destination for select to anon,authenticated using(true);
create policy sights on public.attraction for select to anon,authenticated using(true);
grant select,delete,insert(plan,saved),update(saved) on public.trips to authenticated;
create policy own_trips on public.trips for all to authenticated
 using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
insert into public.destination (id,name,category,hours,bus,cab,room,food) values
(1,'Lonavala','Mountains',2,180,3400,1800,450),
(2,'Alibaug','Beach',4,500,6200,2200,550),
(3,'Matheran','Forest',4,550,6500,2200,550),
(4,'Mahabaleshwar','Mountains',3,450,5900,2400,550),
(5,'Kashid','Beach',5,700,7500,2400,550),
(6,'Bhimashankar','Forest',3,450,5200,1700,400),
(7,'Satara','Heritage',3,320,4900,1700,450),
(8,'Chhatrapati Sambhajinagar','Heritage',6,650,8400,2000,500);
insert into public.attraction (id,destination_id,name,zone,duration,fee,opens,closes) values
(1,1,'Bhushi Dam','South',60,0,540,1080),
(2,1,'Lion’s Point','South',60,0,540,1080),
(3,1,'Karla Caves','East',90,50,540,1020),
(4,1,'Wax Museum','East',60,250,600,1080),
(5,2,'Alibaug Beach','Central',90,0,540,1080),
(6,2,'Varsoli Beach','Central',75,0,540,1080),
(7,2,'Nagaon Beach','South',90,0,540,1080),
(8,2,'Revdanda Fort','South',60,0,540,1080),
(9,3,'Charlotte Lake','South',60,0,540,1080),
(10,3,'Louisa Point','South',90,0,540,1080),
(11,3,'Panorama Point','North',90,0,540,1080),
(12,3,'Echo Point','South',60,0,540,1080),
(13,4,'Venna Lake','Central',90,100,540,1080),
(14,4,'Lingmala Falls','East',90,50,540,1080),
(15,4,'Mapro Garden','East',75,0,540,1080),
(16,4,'Arthur’s Seat','West',90,0,540,1080),
(17,5,'Kashid Beach','Central',120,0,540,1080),
(18,5,'Korlai Fort','North',90,0,540,1080),
(19,5,'Murud Beach','South',90,0,540,1080),
(20,5,'Phansad trails','South',120,100,540,990),
(21,6,'Nature trail','Central',90,0,540,1080),
(22,6,'Bhimashankar Temple','Central',60,0,540,1080),
(23,6,'Gupt Bhimashankar trail','Central',120,0,540,1080),
(24,7,'Ajinkyatara Fort','Central',90,0,540,1080),
(25,7,'Sajjangad Fort','South',110,0,540,1080),
(26,7,'Thoseghar Falls','South',90,50,540,1080),
(27,8,'Bibi Ka Maqbara','City',90,25,540,1080),
(28,8,'Panchakki','City',60,25,540,1080),
(29,8,'Daulatabad Fort','West',120,25,540,1080),
(30,8,'Ellora Caves','West',150,40,540,1050);

