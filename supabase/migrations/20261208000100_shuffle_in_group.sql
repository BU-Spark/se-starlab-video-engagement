-- "By group" randomization: optionally shuffle the blocks inside a group too.
--
-- Groups still trade places as whole units (app/utils/runner/orderBlocks.ts). A group whose blocks have
-- shuffle_in_group = true also has its blocks shuffled among themselves for every participant. The website
-- writes the same value on every block of a group. Additive: older code ignores the column.

alter table public.blocks add column if not exists shuffle_in_group boolean not null default false;

comment on column public.blocks.shuffle_in_group is
  'By-group randomization: shuffle the blocks inside this block''s random_group (set on every block of the group).';
