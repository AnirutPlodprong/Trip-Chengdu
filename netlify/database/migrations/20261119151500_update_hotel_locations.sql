-- Update default hotel locations and Google Maps queries to verified real-world addresses

UPDATE hotels
SET location = 'No. 67 Qingnian Rd, Jinjiang (ตรงข้าม Jiulong Plaza ใกล้ถนนคนเดิน Chunxi Road / Tianfu Square)',
    map_query = 'Chupin Hotel No. 67 Qingnian Road Jinjiang District Chengdu Sichuan China',
    updated_at = NOW()
WHERE id = 'h1';

UPDATE hotels
SET location = 'No. 1 Tianxianqiao South Rd, Jinjiang (ตึก Chengdu Intl Business Bldg C ย่าน Hejiangting ใกล้ Dongmen Bridge)',
    map_query = 'The Hidden House No. 1 Tianxianqiao South Road Jinjiang District Chengdu Sichuan China',
    updated_at = NOW()
WHERE id = 'h2';

UPDATE hotels
SET location = 'Xinian Plaza, No. 200 Xiadong St, Jinjiang (ใกล้สถานี Chunxi Road, Taikoo Li และวัดต้าฉือ)',
    map_query = 'Xinian Plaza No. 200 Xiadong Street Jinjiang District Chengdu Sichuan China',
    updated_at = NOW()
WHERE id = 'h3';

UPDATE hotels
SET location = 'Zhengxi Intl, No. 16 Hongxing Rd Sec 3, Jinjiang (ติดสถานี Chunxi Road ใกล้ตึก IFS & Taikoo Li)',
    map_query = 'No. 16 Hongxing Road Section 3 Jinjiang District Chengdu Sichuan China',
    updated_at = NOW()
WHERE id = 'h4';

UPDATE hotels
SET location = 'No. 37 Xiadongda St, Jinjiang (ใกล้สถานี Chunxi Road เดินไป IFS & Taikoo Li ได้)',
    map_query = 'Anlige New Chinese Apartment No. 37 Xiadongda Street Jinjiang District Chengdu Sichuan China',
    updated_at = NOW()
WHERE id = 'h5';

UPDATE hotels
SET location = 'Junxi Bldg, No. 279 Hongxing Rd Sec 4, Jinjiang (ใกล้สถานี Chunxi Road และ Taikoo Li)',
    map_query = 'No. 279 Hongxing Road Section 4 Jinjiang District Chengdu Sichuan China',
    updated_at = NOW()
WHERE id = 'h6';

UPDATE hotels
SET location = 'No. 5 Dongmadao St, Qingyang (ใกล้วัดเหวินซู Wenshu Monastery & สถานี Chenghuang Temple ห่าง IFS ~3 กม.)',
    map_query = 'Homeinn Plus Hotel No. 5 Dongmadao Street Qingyang District Chengdu Sichuan China',
    updated_at = NOW()
WHERE id = 'h7';

UPDATE hotels
SET location = 'No. 12 Zongfu St, Jinjiang (ห่างสถานี Chunxi Road ~400 ม. ใกล้ตึก IFS & วัดต้าฉือ)',
    map_query = 'Chilling Time Hotel No. 12 Zongfu Street Jinjiang District Chengdu Sichuan China',
    updated_at = NOW()
WHERE id = 'h8';

UPDATE hotels
SET location = 'No. 318 Shangdong St, Jinjiang (ใกล้สถานี Chunxi Road, Taikoo Li และ Tianfu Square)',
    map_query = 'R Royalss Hotel No. 318 Shangdong Street Jinjiang District Chengdu Sichuan China',
    updated_at = NOW()
WHERE id = 'h9';

UPDATE hotels
SET location = 'No. 20 Shuwa North 3rd St, Jinjiang (ย่าน Shudu Mansion ใกล้ถนนคนเดิน Chunxi Road & Tianfu Square)',
    map_query = 'ibis Chengdu Chunxi Road No. 20 Shuwa North 3rd Street Jinjiang District Chengdu Sichuan China',
    updated_at = NOW()
WHERE id = 'h10';

UPDATE hotels
SET location = 'No. 30 Fuxing St, Jinjiang (ย่านห้าง Wangfujing เดินไป Chunxi Road / IFS ~5-10 นาที ใกล้สถานี 2nd People''s Hospital)',
    map_query = 'Atour Hotel No. 30 Fuxing Street Jinjiang District Chengdu Sichuan China',
    updated_at = NOW()
WHERE id = 'h11';

UPDATE hotels
SET location = 'No. 132 Yusha Rd, Qingyang (ใกล้สถานี Taisheng South Rd สาย 4 เดิน ~3 นาที ใกล้ย่าน Chunxi Road)',
    map_query = 'Lavande Hotel No. 132 Yusha Road Qingyang District Chengdu Sichuan China',
    updated_at = NOW()
WHERE id = 'h12';

UPDATE hotels
SET location = 'Kaisa Tianyue, No. 63 Jinxing Rd, Jinjiang (ใกล้สถานี Jinjiang Hotel / Chunxi Road ห่างถนนชุนซี ~800 ม.)',
    map_query = 'Kaisa Tianyue No. 63 Jinxing Road Jinjiang District Chengdu Sichuan China',
    updated_at = NOW()
WHERE id = 'h13';

UPDATE hotels
SET location = 'No. 246 Shangdong St, Jinjiang (ถนน Dongda St ใกล้สถานี Chunxi Road, IFS & Taikoo Li)',
    map_query = 'Anyee Xinliang Hotel No. 246 Shangdong Street Jinjiang District Chengdu Sichuan China',
    updated_at = NOW()
WHERE id = 'h14';

UPDATE hotels
SET location = 'No. 12 Hongxing Rd Sec 2, Jinjiang (ใกล้สถานี 2nd Chengdu People''s Hospital สาย 3/4 และย่าน Chunxi Road / Taikoo Li)',
    map_query = 'Nicesoe Hotel No. 12 Hongxing Road Section 2 Chengdu Sichuan China',
    updated_at = NOW()
WHERE id = 'h15';

UPDATE hotels
SET location = 'No. 33 Sansheng St, Jinjiang (ห่างสถานี Chunxi Road ~300 ม. ใกล้ IFS & Taikoo Li)',
    map_query = 'City Cottage Hotel No. 33 Sansheng Street Jinjiang District Chengdu Sichuan China',
    updated_at = NOW()
WHERE id = 'h16';

UPDATE hotels
SET location = 'No. 62 Zhuangfang Village, Putou, Li County (ริมถนน Lixiao Rd ห่างปากทางอุทยานปี้เผิงโกว ~1.4 กม.)',
    map_query = 'Urban Convenience Hotel Putou Township Li County Bipenggou Sichuan China',
    updated_at = NOW()
WHERE id = 'h17';

UPDATE hotels
SET location = 'No. 26 Shuangdiao Village, Rilong Town, Xiaojin (ห่างอุทยานสี่ดรุณี ~4-5 กม.)',
    map_query = 'Guishan Muyun Rilong Town Xiaojin County Mount Siguniang Sichuan China',
    updated_at = NOW()
WHERE id = 'h18';

UPDATE hotels
SET location = 'Lvyou Rd, Changping Village, Siguniangshan Town, Xiaojin (ติดศูนย์บริการนักท่องเที่ยวหุบเขาฉางผิง เดิน ~3-5 นาที)',
    map_query = 'Chang Ping Inn Changping Village Siguniangshan Town Xiaojin Sichuan China',
    updated_at = NOW()
WHERE id = 'h19';

UPDATE hotels
SET location = 'No. 14 Jinzi St, Changping Village, Siguniangshan Town, Xiaojin (ห่างศูนย์นักท่องเที่ยวหุบเขาฉางผิง ~500 ม.)',
    map_query = 'Mist Island Mountain Lodge Jinzi Street Siguniangshan Town Xiaojin Sichuan China',
    updated_at = NOW()
WHERE id = 'h20';
