begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
select is(content_policy_private.evaluate(jsonb_build_object('body',word),null,context)->>'decision','block',
 'strict floor case '||ordinality||' context '||context)
from unnest(array['đmm','ngu','cc','dmm','đ.m.m','đ​mm','địt mẹ','dit me','đụ má','du ma','cặc','lồn','fuck','shit']) with ordinality words(word,ordinality)
cross join unnest(array['content','prose','feedback']) contexts(context);
select is(content_policy_private.evaluate(jsonb_build_object('body',word),null,'content')->>'decision','allow','benign text case '||ordinality)
from unnest(array['Giày nhẹ cho ngày mới','Các nguồn dữ liệu công khai','Ngủ đủ giấc','Công cụ marketing','accompany accounting','Hướng dẫn chăm sóc giày','Không đủ mẫu để kết luận','Đội ngũ tư vấn','CCS và VCLibrary','Sugar sunshine','LOL']) with ordinality words(word,ordinality);
select ok(media_private.has_external_media('{"mediaAssets":[{"previewDataUrl":"data:image/png;base64,AA=="}]}'),'inline preview detected recursively');
select ok(media_private.has_external_media('{"payload":{"image_url":"https://example.test/a.jpg"}}'),'external image detected');
select ok(not media_private.has_external_media('{"sources":[{"url":"https://example.test/research"}]}'),'research links remain legitimate');
select ok(not media_private.has_external_media('{"mediaAssetIds":[],"mediaAssets":[]}'),'empty media metadata accepted');
select is(content_policy_private.evaluate('{"body":"Clean"}',null,'content')->>'policyVersion','1.1.0','policy version upgraded');
select ok(not has_function_privilege('authenticated','content_policy_private.evaluate_v1(jsonb,jsonb,text)','EXECUTE'),'old evaluator not exposed as bypass');
select * from finish();
rollback;
