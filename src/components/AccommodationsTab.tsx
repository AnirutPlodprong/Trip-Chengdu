'use client';

import { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  chakra,
  Flex,
  HStack,
  Input,
  NativeSelect,
  SimpleGrid,
  Text,
  VStack,
} from '@chakra-ui/react';
import { HotelCard } from '@/components/HotelCard';
import { TAG_COLOR_PALETTE } from '@/data/tripDefaults';
import { getHotelMidPrice, getTagColor, getTagObj } from '@/lib/tripUtils';
import type { HotelItem, HotelSortBy, TagFilterId, TagItem, TagMatchMode } from '@/types/trip';

interface AccommodationsTabProps {
  hotels: HotelItem[];
  tags: TagItem[];
  onToggleStar: (hotelId: string) => void;
  onOpenAddHotel: () => void;
  onOpenEditHotel: (hotel: HotelItem) => void;
  onOpenManageTags: () => void;
  onOpenQuickTag: (hotelId: string) => void;
  onDeleteHotel: (hotel: HotelItem) => void;
  onOpenLightbox: (src: string, title: string, hotel: HotelItem) => void;
}

export function AccommodationsTab({
  hotels,
  tags,
  onToggleStar,
  onOpenAddHotel,
  onOpenEditHotel,
  onOpenManageTags,
  onOpenQuickTag,
  onDeleteHotel,
  onOpenLightbox,
}: AccommodationsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilters, setSelectedFilters] = useState<TagFilterId[]>([]);
  const [matchMode, setMatchMode] = useState<TagMatchMode>('OR');
  const [sortBy, setSortBy] = useState<HotelSortBy>('default');

  const effectiveFilters = useMemo(
    () =>
      selectedFilters.filter(
        (id) => id === 'STARRED' || id === 'BUDGET' || tags.some((t) => t.id === id),
      ),
    [selectedFilters, tags],
  );

  const toggleFilter = (id: TagFilterId) => {
    setSelectedFilters((prev) => {
      const cleaned = prev.filter(
        (fid) => fid === 'STARRED' || fid === 'BUDGET' || tags.some((t) => t.id === fid),
      );
      return cleaned.includes(id)
        ? cleaned.filter((item) => item !== id)
        : [...cleaned, id];
    });
  };

  const kpis = useMemo(() => {
    const pricedHotels = hotels.filter((h) => typeof h.priceMin === 'number');
    const allMins = pricedHotels.map((h) => h.priceMin as number);
    const allMaxs = pricedHotels.map((h) =>
      typeof h.priceMax === 'number' ? h.priceMax : (h.priceMin as number),
    );
    const globalMin = allMins.length ? Math.min(...allMins) : 0;
    const globalMax = allMaxs.length ? Math.max(...allMaxs) : 2200;
    const avgMid = pricedHotels.length
      ? Math.round(
          pricedHotels.reduce((sum, h) => sum + (getHotelMidPrice(h) ?? 0), 0) /
            pricedHotels.length,
        )
      : 0;
    const budgetHotels = pricedHotels.filter((h) => (h.priceMin as number) < 900);
    const lowestHotel = pricedHotels
      .slice()
      .sort((a, b) => (a.priceMin as number) - (b.priceMin as number))[0];
    const starredCount = hotels.filter((h) => h.starred).length;
    const zoneTags = tags.slice(0, 3);
    const zoneBreakdown = zoneTags.map(
      (t) => `${t.name} ${hotels.filter((h) => h.tags.includes(t.id)).length}`,
    );
    const scaleMax = Math.max(globalMax, 1000);

    return {
      pricedCount: pricedHotels.length,
      hasMins: allMins.length > 0,
      globalMin,
      globalMax,
      avgMid,
      budgetCount: budgetHotels.length,
      lowestHotel,
      starredCount,
      zoneBreakdown,
      scaleMax,
    };
  }, [hotels, tags]);

  const filteredHotels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSingleFilter = (h: HotelItem, fid: TagFilterId) => {
      if (fid === 'STARRED') return Boolean(h.starred);
      if (fid === 'BUDGET') return typeof h.priceMin === 'number' && h.priceMin < 900;
      return h.tags.includes(fid);
    };

    const list = hotels.filter((h) => {
      if (effectiveFilters.length > 0) {
        const matched =
          matchMode === 'AND'
            ? effectiveFilters.every((fid) => matchesSingleFilter(h, fid))
            : effectiveFilters.some((fid) => matchesSingleFilter(h, fid));
        if (!matched) return false;
      }
      if (!q) return true;
      const tagNames = h.tags.map((tid) => getTagObj(tags, tid).name).join(' ');
      const hay = `${h.name} ${h.location} ${h.priceNote} ${tagNames}`.toLowerCase();
      return hay.includes(q);
    });

    if (sortBy === 'default') return list;

    return list.slice().sort((a, b) => {
      if (sortBy === 'price-asc') {
        const pa = typeof a.priceMin === 'number' ? a.priceMin : 999999;
        const pb = typeof b.priceMin === 'number' ? b.priceMin : 999999;
        return pa - pb;
      }
      if (sortBy === 'price-desc') {
        const pa =
          typeof a.priceMax === 'number'
            ? a.priceMax
            : typeof a.priceMin === 'number'
              ? a.priceMin
              : -1;
        const pb =
          typeof b.priceMax === 'number'
            ? b.priceMax
            : typeof b.priceMin === 'number'
              ? b.priceMin
              : -1;
        return pb - pa;
      }
      if (sortBy === 'starred') {
        if (a.starred !== b.starred) return a.starred ? -1 : 1;
        return (a.order || 999) - (b.order || 999);
      }
      if (sortBy === 'name-asc') {
        return a.name.localeCompare(b.name, 'th');
      }
      return 0;
    });
  }, [hotels, tags, effectiveFilters, matchMode, searchQuery, sortBy]);

  return (
    <VStack align="stretch" gap={5}>
      {/* Infographic KPI Strip */}
      <SimpleGrid
        columns={{ base: 1, sm: 2, lg: 4 }}
        gap={3.5}
        aria-label="สรุปภาพรวมที่พัก"
      >
        <Card.Root
          bg="white"
          rounded="2xl"
          borderWidth="1px"
          borderColor="gray.200"
          borderTopWidth="4px"
          borderTopColor="#0d9488"
          shadow="xs"
        >
          <Card.Body p={4} gap={1.5}>
            <Text fontSize="xs" fontWeight="semibold" color="gray.600">
              จำนวนที่พักทั้งหมด
            </Text>
            <Text fontSize="2xl" fontWeight="extrabold" color="gray.900" lineHeight="1.2">
              {hotels.length} แห่ง
            </Text>
            <Text fontSize="xs" color="gray.500" lineClamp={2}>
              {kpis.zoneBreakdown.length ? kpis.zoneBreakdown.join(' • ') : 'ยังไม่มี Tag'}
            </Text>
          </Card.Body>
        </Card.Root>

        <Card.Root
          bg="white"
          rounded="2xl"
          borderWidth="1px"
          borderColor="gray.200"
          borderTopWidth="4px"
          borderTopColor="#0284c7"
          shadow="xs"
        >
          <Card.Body p={4} gap={1.5}>
            <Text fontSize="xs" fontWeight="semibold" color="gray.600">
              ช่วงราคาที่สำรวจ (ต่อคืน)
            </Text>
            <Text fontSize="xl" fontWeight="extrabold" color="gray.900" lineHeight="1.25">
              {kpis.hasMins
                ? `${kpis.globalMin.toLocaleString()} – ${kpis.globalMax.toLocaleString()} ฿`
                : 'ยังไม่มีข้อมูลราคา'}
            </Text>
            <Text fontSize="xs" color="gray.500">
              {kpis.avgMid
                ? `ราคาเฉลี่ยกลาง ~${kpis.avgMid.toLocaleString()} ฿/คืน (มีราคา ${kpis.pricedCount} แห่ง)`
                : 'เพิ่มราคาที่พักเพื่อคำนวณค่าเฉลี่ย'}
            </Text>
          </Card.Body>
        </Card.Root>

        <Card.Root
          bg="white"
          rounded="2xl"
          borderWidth="1px"
          borderColor="gray.200"
          borderTopWidth="4px"
          borderTopColor="#16a34a"
          shadow="xs"
        >
          <Card.Body p={4} gap={1.5}>
            <Flex align="center" justify="space-between" gap={2}>
              <Text fontSize="xs" fontWeight="semibold" color="gray.600">
                ตัวเลือกคุ้มค่า (&lt; 900 ฿)
              </Text>
              <Button
                size="2xs"
                variant="subtle"
                colorPalette="green"
                rounded="full"
                onClick={() => toggleFilter('BUDGET')}
              >
                {effectiveFilters.includes('BUDGET') ? 'เอาตัวกรองออก' : 'กรองดูเลย'}
              </Button>
            </Flex>
            <Text fontSize="2xl" fontWeight="extrabold" color="gray.900" lineHeight="1.2">
              {kpis.budgetCount} แห่ง
            </Text>
            <Text fontSize="xs" color="gray.500" lineClamp={1}>
              {kpis.lowestHotel
                ? `ถูกสุด: ${kpis.lowestHotel.name.split('(')[0].trim()} (${(kpis.lowestHotel.priceMin as number).toLocaleString()} ฿)`
                : 'ยังไม่มีรายการที่ระบุราคา'}
            </Text>
          </Card.Body>
        </Card.Root>

        <Card.Root
          bg="white"
          rounded="2xl"
          borderWidth="1px"
          borderColor="gray.200"
          borderTopWidth="4px"
          borderTopColor="#f59e0b"
          shadow="xs"
        >
          <Card.Body p={4} gap={1.5}>
            <Flex align="center" justify="space-between" gap={2}>
              <Text fontSize="xs" fontWeight="semibold" color="gray.600">
                รายการที่พักติดดาว
              </Text>
              <Button
                size="2xs"
                variant="subtle"
                colorPalette="amber"
                rounded="full"
                onClick={() => toggleFilter('STARRED')}
              >
                {effectiveFilters.includes('STARRED') ? 'เอาตัวกรองออก' : 'ดูเฉพาะที่ติดดาว'}
              </Button>
            </Flex>
            <Text fontSize="2xl" fontWeight="extrabold" color="gray.900" lineHeight="1.2">
              {kpis.starredCount} แห่ง
            </Text>
            <Text fontSize="xs" color="gray.500">
              คลิกปุ่มดาวบนการ์ดเพื่อ Shortlist
            </Text>
          </Card.Body>
        </Card.Root>
      </SimpleGrid>

      {/* Search & Tag Filter Bar */}
      <Card.Root
        as="search"
        aria-label="ค้นหาและกรองรายการที่พัก"
        bg="white"
        rounded="2xl"
        borderWidth="1px"
        borderColor="gray.200"
        shadow="xs"
      >
        <Card.Body p={{ base: 4, md: 5 }} gap={4}>
          <Flex wrap="wrap" gap={3.5} align="flex-end">
            <Box flex="1" minW={{ base: '100%', md: '280px' }}>
              <chakra.label
                htmlFor="hotel-search-input"
                display="block"
                fontSize="xs"
                fontWeight="bold"
                color="gray.700"
                mb={1.5}
              >
                ค้นหาชื่อที่พัก / Location / Tag
              </chakra.label>
              <Box position="relative">
                <Box
                  position="absolute"
                  left={3}
                  top="50%"
                  transform="translateY(-50%)"
                  color="gray.400"
                  pointerEvents="none"
                  zIndex={1}
                >
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                </Box>
                <Input
                  type="search"
                  id="hotel-search-input"
                  pl={9}
                  bg="gray.50"
                  borderColor="gray.300"
                  rounded="lg"
                  size="md"
                  placeholder="พิมพ์ชื่อโรงแรม เช่น Nicesoe, Taikoo Li, IFS, สี่ดรุณี..."
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </Box>
            </Box>

            <Box minW={{ base: '100%', sm: '210px' }}>
              <chakra.label
                htmlFor="hotel-sort-select"
                display="block"
                fontSize="xs"
                fontWeight="bold"
                color="gray.700"
                mb={1.5}
              >
                เรียงลำดับ
              </chakra.label>
              <NativeSelect.Root size="md">
                <NativeSelect.Field
                  id="hotel-sort-select"
                  bg="gray.50"
                  borderColor="gray.300"
                  rounded="lg"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as HotelSortBy)}
                >
                  <option value="default">ลำดับตามเอกสารต้นฉบับ</option>
                  <option value="price-asc">ราคาต่ำ → สูง</option>
                  <option value="price-desc">ราคาสูง → ต่ำ</option>
                  <option value="starred">ติดดาวขึ้นก่อน</option>
                  <option value="name-asc">ชื่อที่พัก A → Z</option>
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Box>

            <HStack gap={2.5} flexWrap="wrap">
              <Button variant="outline" rounded="lg" size="md" onClick={onOpenManageTags}>
                จัดการ Tag / Label
              </Button>
              <Button
                bg="jade.700"
                color="white"
                _hover={{ bg: 'jade.800' }}
                rounded="lg"
                size="md"
                onClick={onOpenAddHotel}
              >
                <Text as="span" aria-hidden="true">
                  +
                </Text>
                เพิ่มที่พัก
              </Button>
            </HStack>
          </Flex>

          <Flex
            wrap="wrap"
            gap={2}
            role="group"
            aria-label="กรองตาม Tag และ Label (เลือกได้หลายรายการ)"
          >
            <Button
              size="xs"
              rounded="full"
              variant={effectiveFilters.length === 0 ? 'solid' : 'outline'}
              bg={effectiveFilters.length === 0 ? 'jade.800' : 'white'}
              color={effectiveFilters.length === 0 ? 'white' : 'gray.700'}
              borderColor={effectiveFilters.length === 0 ? 'jade.800' : 'gray.300'}
              aria-pressed={effectiveFilters.length === 0}
              onClick={() => setSelectedFilters([])}
            >
              ทั้งหมด ({hotels.length})
            </Button>

            <Button
              size="xs"
              rounded="full"
              variant="outline"
              aria-pressed={effectiveFilters.includes('STARRED')}
              bg={effectiveFilters.includes('STARRED') ? TAG_COLOR_PALETTE[2].solid : 'white'}
              color={effectiveFilters.includes('STARRED') ? 'white' : 'gray.700'}
              borderColor={
                effectiveFilters.includes('STARRED') ? TAG_COLOR_PALETTE[2].solid : 'gray.300'
              }
              _hover={{
                borderColor: TAG_COLOR_PALETTE[2].solid,
              }}
              onClick={() => toggleFilter('STARRED')}
            >
              <Box
                as="span"
                boxSize="8px"
                rounded="full"
                bg={effectiveFilters.includes('STARRED') ? 'white' : TAG_COLOR_PALETTE[2].solid}
              />
              ติดดาว ({kpis.starredCount})
            </Button>

            <Button
              size="xs"
              rounded="full"
              variant="outline"
              aria-pressed={effectiveFilters.includes('BUDGET')}
              bg={effectiveFilters.includes('BUDGET') ? TAG_COLOR_PALETTE[3].solid : 'white'}
              color={effectiveFilters.includes('BUDGET') ? 'white' : 'gray.700'}
              borderColor={
                effectiveFilters.includes('BUDGET') ? TAG_COLOR_PALETTE[3].solid : 'gray.300'
              }
              _hover={{
                borderColor: TAG_COLOR_PALETTE[3].solid,
              }}
              onClick={() => toggleFilter('BUDGET')}
            >
              <Box
                as="span"
                boxSize="8px"
                rounded="full"
                bg={effectiveFilters.includes('BUDGET') ? 'white' : TAG_COLOR_PALETTE[3].solid}
              />
              คุ้มค่า &lt; 900฿ ({kpis.budgetCount})
            </Button>

            {tags.map((tag) => {
              const cnt = hotels.filter((h) => h.tags.includes(tag.id)).length;
              const color = getTagColor(tag.colorId);
              const isPressed = effectiveFilters.includes(tag.id);
              return (
                <Button
                  key={tag.id}
                  size="xs"
                  rounded="full"
                  variant="outline"
                  aria-pressed={isPressed}
                  bg={isPressed ? color.solid : 'white'}
                  color={isPressed ? 'white' : 'gray.700'}
                  borderColor={isPressed ? color.solid : 'gray.300'}
                  _hover={{ borderColor: color.solid }}
                  onClick={() => toggleFilter(tag.id)}
                >
                  <Box
                    as="span"
                    boxSize="8px"
                    rounded="full"
                    bg={isPressed ? 'white' : color.solid}
                  />
                  {tag.name} ({cnt})
                </Button>
              );
            })}
          </Flex>
        </Card.Body>
      </Card.Root>

      {/* Results Meta */}
      <Flex justify="space-between" align="center" wrap="wrap" gap={2.5} px={1}>
        <Text fontSize="sm" fontWeight="medium" color="gray.600">
          แสดง {filteredHotels.length} จาก {hotels.length} ที่พัก
          {effectiveFilters.length > 0 ? ` • เลือก ${effectiveFilters.length} ตัวกรอง` : ''}
        </Text>

        <HStack gap={2} flexWrap="wrap">
          {effectiveFilters.length >= 2 ? (
            <HStack
              gap={1}
              bg="white"
              p={1}
              rounded="lg"
              borderWidth="1px"
              borderColor="gray.200"
              role="group"
              aria-label="เงื่อนไขการกรองหลาย Tag"
            >
              <Button
                size="2xs"
                rounded="md"
                variant={matchMode === 'OR' ? 'solid' : 'ghost'}
                bg={matchMode === 'OR' ? 'jade.700' : 'transparent'}
                color={matchMode === 'OR' ? 'white' : 'gray.600'}
                aria-pressed={matchMode === 'OR'}
                onClick={() => setMatchMode('OR')}
              >
                อย่างน้อย 1 Tag (OR)
              </Button>
              <Button
                size="2xs"
                rounded="md"
                variant={matchMode === 'AND' ? 'solid' : 'ghost'}
                bg={matchMode === 'AND' ? 'jade.700' : 'transparent'}
                color={matchMode === 'AND' ? 'white' : 'gray.600'}
                aria-pressed={matchMode === 'AND'}
                onClick={() => setMatchMode('AND')}
              >
                ครบทุก Tag (AND)
              </Button>
            </HStack>
          ) : null}

          {effectiveFilters.length > 0 || searchQuery.trim() ? (
            <Button
              size="xs"
              variant="outline"
              rounded="lg"
              onClick={() => {
                setSelectedFilters([]);
                setSearchQuery('');
              }}
            >
              ล้างตัวกรองทั้งหมด
            </Button>
          ) : null}
        </HStack>
      </Flex>

      {/* Accommodation Cards Grid */}
      {!filteredHotels.length ? (
        <Card.Root
          bg="white"
          rounded="2xl"
          borderWidth="1px"
          borderStyle="dashed"
          borderColor="gray.300"
        >
          <Card.Body py={12} px={6} textAlign="center" alignItems="center" gap={3}>
            <Text fontSize="md" fontWeight="bold" color="gray.800">
              ไม่พบที่พักที่ตรงกับคำค้นหาหรือ Tag ที่เลือก
            </Text>
            <Text fontSize="sm" color="gray.500">
              ลองเปลี่ยนคำค้นหา ล้างตัวกรอง หรือเพิ่มที่พักใหม่ลงในรายการ
            </Text>
            <Button
              size="sm"
              variant="outline"
              rounded="lg"
              onClick={() => {
                setSelectedFilters([]);
                setSearchQuery('');
              }}
            >
              แสดงที่พักทั้งหมด
            </Button>
          </Card.Body>
        </Card.Root>
      ) : (
        <SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} gap={5}>
          {filteredHotels.map((hotel, idx) => (
            <HotelCard
              key={hotel.id}
              hotel={hotel}
              renderIdx={idx}
              scaleMax={kpis.scaleMax}
              tags={tags}
              onToggleStar={onToggleStar}
              onOpenEdit={onOpenEditHotel}
              onOpenQuickTag={onOpenQuickTag}
              onDeleteHotel={onDeleteHotel}
              onOpenLightbox={onOpenLightbox}
            />
          ))}
        </SimpleGrid>
      )}
    </VStack>
  );
}
