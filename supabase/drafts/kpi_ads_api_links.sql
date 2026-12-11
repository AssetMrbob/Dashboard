-- Additive, one-time link of API ad identity to original creative. Existing labels remain valid.
alter table public.ads_api_labels add column content_url text check(content_url is null or (length(content_url)<=1000 and content_url~*'^https?://[^[:space:]]+$'));
