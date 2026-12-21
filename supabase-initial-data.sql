-- UNDER MOONBOW initial data. Run once in Supabase SQL Editor.
-- Adds one work, 11 actors, and 6 placeholder cast slots without deleting existing data.
do $$
declare v_work uuid;
begin
  select id into v_work from public.works where title = 'UNDER MOONBOW' limit 1;
  if v_work is null then
    insert into public.works(title, description) values ('UNDER MOONBOW','Casting board') returning id into v_work;
  end if;
  insert into public.actors(work_id,name,photo_path)
  select v_work,x.name,'actors/'||x.file
  from (values
    ('강찬','KC.jpg'),('김병영','KBY.jpg'),('김태오','KTO.jpg'),('박혜원','PHY.jpg'),
    ('서예준','SYJ.jpg'),('안유진','AYJ.jpg'),('유지윤','YJY.jpg'),('이주순','LJS.jpg'),
    ('이진혁','LJH.jpg'),('조현우','JHW.jpg'),('홍륜희','HRH.jpg')
  ) as x(name,file)
  where not exists(select 1 from public.actors a where a.work_id=v_work and a.name=x.name);
  insert into public.casting_roles(work_id,name,sort_order)
  select v_work,x.name,x.sort_order
  from (values ('CAST 01',1),('CAST 02',2),('CAST 03',3),('CAST 04',4),('CAST 05',5),('CAST 06',6)) as x(name,sort_order)
  where not exists(select 1 from public.casting_roles r where r.work_id=v_work and r.sort_order=x.sort_order);
end $$;