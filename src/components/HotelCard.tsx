'use client';

import { useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Card,
  chakra,
  Flex,
  Heading,
  HStack,
  IconButton,
  Link,
  Text,
  VStack,
} from '@chakra-ui/react';
import { StarIcon } from '@/components/Icons';
import {
  buildGoogleMapsUrl,
  getBookingSourceLabel,
  getTagColor,
  getTagObj,
  safeExternalUrl,
  safeImageSrc,
} from '@/lib/tripUtils';
import type { HotelItem, TagItem } from '@/types/trip';

interface HotelCardProps {
  hotel: HotelItem;
  renderIdx: number;
  scaleMax: number;
  tags: TagItem[];
  onToggleStar: (hotelId: string) => void;
  onOpenEdit: (hotel: HotelItem) => void;
  onOpenQuickTag: (hotelId: string) => void;
  onDeleteHotel: (hotel: HotelItem) => void;
  onOpenLightbox: (src: string, title: string, hotel: HotelItem) => void;
}

export function HotelCard({
  hotel,
  renderIdx,
  scaleMax,
  tags,
  onToggleStar,
  onOpenEdit,
  onOpenQuickTag,
  onDeleteHotel,
  onOpenLightbox,
}: HotelCardProps) {
  const validPhotos = (hotel.photos || []).map(safeImageSrc).filter(Boolean);
  const validMapImage = safeImageSrc(hotel.mapImage);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const safeIdx = validPhotos.length ? photoIdx % validPhotos.length : 0;
  const activePhotoSrc = validPhotos[safeIdx] || '';
  const showPhoto = Boolean(activePhotoSrc) && failedSrc !== activePhotoSrc;

  const numLabel = `#${String(hotel.order || renderIdx + 1).padStart(2, '0')}`;
  const hasPrice = typeof hotel.priceMin === 'number';
  const maxVal = hasPrice
    ? typeof hotel.priceMax === 'number'
      ? Math.max(hotel.priceMax, hotel.priceMin as number)
      : (hotel.priceMin as number)
    : 0;

  let priceDisplay = 'ยังไม่ระบุราคา';
  if (hasPrice) {
    priceDisplay =
      hotel.priceMin === maxVal
        ? `${(hotel.priceMin as number).toLocaleString()} ฿`
        : `${(hotel.priceMin as number).toLocaleString()} – ${maxVal.toLocaleString()} ฿`;
  } else if (hotel.status === 'full') {
    priceDisplay = 'Trip เต็ม (รออัปเดต)';
  }

  const gaugePct = hasPrice ? Math.min(100, Math.max(8, (maxVal / scaleMax) * 100)) : 0;
  const safeBookUrl = safeExternalUrl(hotel.bookingUrl);

  return (
    <Card.Root
      as="article"
      id={`hotel-card-${hotel.id}`}
      bg="white"
      rounded="2xl"
      overflow="hidden"
      borderWidth={hotel.starred ? '2px' : '1px'}
      borderColor={hotel.starred ? 'amber.400' : 'gray.200'}
      shadow={hotel.starred ? 'md' : 'xs'}
      _hover={{ shadow: 'md', transform: 'translateY(-2px)' }}
      transition="all 0.2s ease"
      display="flex"
      flexDirection="column"
    >
      {/* Media Header */}
      <Box position="relative" h="200px" bg="gray.100" overflow="hidden">
        {showPhoto ? (
          <chakra.img
            src={activePhotoSrc}
            alt={`รูปห้องพัก ${hotel.name}`}
            width={640}
            height={400}
            fetchPriority={renderIdx < 2 ? 'high' : undefined}
            loading={renderIdx > 2 ? 'lazy' : undefined}
            onError={() => setFailedSrc(activePhotoSrc)}
            onClick={() => onOpenLightbox(activePhotoSrc, `${hotel.name} — ภาพห้องพัก`, hotel)}
            w="100%"
            h="100%"
            objectFit="cover"
            cursor="zoom-in"
          />
        ) : (
          <Flex
            direction="column"
            align="center"
            justify="center"
            h="100%"
            p={4}
            gap={2.5}
            bg="linear-gradient(135deg, #f0fdfa 0%, #f8fafc 100%)"
            textAlign="center"
          >
            <Text fontSize="sm" fontWeight="bold" color="gray.700" lineClamp={2}>
              {hotel.name}
            </Text>
            <Button
              size="xs"
              variant="outline"
              bg="white"
              rounded="lg"
              onClick={() => onOpenEdit(hotel)}
            >
              + แนบรูปภาพ
            </Button>
          </Flex>
        )}

        {(showPhoto && validPhotos.length > 1) || validMapImage ? (
          <Flex
            position="absolute"
            bottom={2.5}
            left={2.5}
            right={2.5}
            justify="space-between"
            align="center"
            pointerEvents="none"
          >
            {showPhoto && validPhotos.length > 1 ? (
              <Button
                size="2xs"
                rounded="full"
                bg="blackAlpha.700"
                color="white"
                _hover={{ bg: 'blackAlpha.800' }}
                pointerEvents="auto"
                onClick={(e) => {
                  e.stopPropagation();
                  setPhotoIdx((prev) => (prev + 1) % validPhotos.length);
                }}
              >
                รูป {safeIdx + 1}/{validPhotos.length}
              </Button>
            ) : (
              <Box />
            )}

            {validMapImage ? (
              <Button
                size="2xs"
                rounded="full"
                bg="blackAlpha.700"
                color="white"
                _hover={{ bg: 'blackAlpha.800' }}
                pointerEvents="auto"
                onClick={() =>
                  onOpenLightbox(validMapImage, `แผนที่ตั้ง: ${hotel.name}`, hotel)
                }
              >
                {showPhoto && validPhotos.length > 1 ? 'ภาพแผนที่' : 'ดูภาพแผนที่'}
              </Button>
            ) : null}
          </Flex>
        ) : null}

        {/* Top Overlay (Index + Status + Star) */}
        <Flex
          position="absolute"
          top={2.5}
          left={2.5}
          right={2.5}
          justify="space-between"
          align="center"
          pointerEvents="none"
        >
          <HStack gap={1.5} pointerEvents="auto">
            <Badge
              px={2.5}
              py={0.5}
              rounded="full"
              bg="blackAlpha.750"
              color="white"
              fontSize="xs"
              fontWeight="bold"
            >
              {numLabel}
            </Badge>
            {hotel.status === 'full' ? (
              <Badge px={2.5} py={0.5} rounded="full" colorPalette="red" variant="solid" fontSize="xs">
                Trip เต็ม
              </Badge>
            ) : hotel.status === 'tbd' ? (
              <Badge px={2.5} py={0.5} rounded="full" colorPalette="amber" variant="solid" fontSize="xs">
                รอเช็กราคา
              </Badge>
            ) : hotel.isCustom ? (
              <Badge px={2.5} py={0.5} rounded="full" colorPalette="teal" variant="solid" fontSize="xs">
                เพิ่มเอง
              </Badge>
            ) : null}
          </HStack>

          <IconButton
            size="sm"
            rounded="full"
            pointerEvents="auto"
            bg={hotel.starred ? 'amber.400' : 'whiteAlpha.900'}
            color={hotel.starred ? 'white' : 'gray.600'}
            _hover={{
              bg: hotel.starred ? 'amber.500' : 'white',
              transform: 'scale(1.06)',
            }}
            shadow="sm"
            aria-pressed={Boolean(hotel.starred)}
            aria-label={hotel.starred ? `เอาดาวออกจาก ${hotel.name}` : `ติดดาวให้ ${hotel.name}`}
            onClick={() => onToggleStar(hotel.id)}
          >
            <StarIcon filled={Boolean(hotel.starred)} />
          </IconButton>
        </Flex>
      </Box>

      {/* Card Body */}
      <Card.Body p={4} gap={3} flex="1" display="flex" flexDirection="column">
        <Flex justify="space-between" align="flex-start" gap={2}>
          <Heading as="h3" size="sm" fontWeight="bold" color="gray.900" lineHeight="1.35">
            {hotel.name}
          </Heading>
          <Badge
            flexShrink={0}
            px={2}
            py={0.5}
            rounded="md"
            variant="subtle"
            colorPalette="gray"
            fontSize="2xs"
          >
            {getBookingSourceLabel(hotel.bookingUrl)}
          </Badge>
        </Flex>

        {/* Tags Row */}
        <Flex wrap="wrap" gap={1.5} align="center">
          {hotel.tags.map((tid) => {
            const tagObj = getTagObj(tags, tid);
            const color = getTagColor(tagObj.colorId);
            return (
              <Badge
                key={tid}
                px={2.5}
                py={0.5}
                rounded="full"
                fontSize="2xs"
                fontWeight="semibold"
                borderWidth="1px"
                style={{
                  backgroundColor: color.bg,
                  color: color.fg,
                  borderColor: color.border,
                }}
              >
                {tagObj.name}
              </Badge>
            );
          })}
          <Button
            size="2xs"
            variant="outline"
            rounded="full"
            borderStyle="dashed"
            color="gray.600"
            aria-label={`จัดการ Tag ของ ${hotel.name}`}
            onClick={() => onOpenQuickTag(hotel.id)}
          >
            + Tag
          </Button>
        </Flex>

        {/* Location + Google Maps Direct Link */}
        <Box bg="gray.50" p={2.5} rounded="xl" borderWidth="1px" borderColor="gray.100">
          <Text fontSize="xs" color="gray.700" lineHeight="1.45">
            {hotel.location || 'ระบุตำแหน่งในเฉิงตู'}
          </Text>
          <Link
            href={buildGoogleMapsUrl(hotel)}
            target="_blank"
            rel="noopener noreferrer"
            fontSize="xs"
            fontWeight="semibold"
            color="jade.700"
            mt={1}
            display="inline-block"
            _hover={{ textDecoration: 'underline', color: 'jade.800' }}
          >
            เปิดใน Google Maps ↗
          </Link>
        </Box>

        {/* Price Infographic Box */}
        <VStack
          align="stretch"
          gap={1.5}
          mt="auto"
          p={3}
          rounded="xl"
          borderWidth="1px"
          bg={hotel.status === 'full' ? 'red.50' : !hasPrice ? 'amber.50' : 'jade.50'}
          borderColor={hotel.status === 'full' ? 'red.200' : !hasPrice ? 'amber.200' : 'jade.200'}
        >
          <Flex justify="space-between" align="baseline" gap={2}>
            <Text
              fontSize="lg"
              fontWeight="extrabold"
              color={hotel.status === 'full' ? 'red.700' : !hasPrice ? 'amber.800' : 'jade.900'}
            >
              {priceDisplay}
            </Text>
            {hasPrice ? (
              <Text fontSize="2xs" fontWeight="medium" color="jade.700">
                ต่อคืน (THB)
              </Text>
            ) : null}
          </Flex>

          {hasPrice ? (
            <Box h="6px" w="100%" bg="jade.100" rounded="full" overflow="hidden">
              <Box
                h="100%"
                bg="jade.600"
                rounded="full"
                style={{ width: `${gaugePct.toFixed(1)}%` }}
              />
            </Box>
          ) : null}

          {hotel.priceNote ? (
            <Text fontSize="xs" color="gray.600">
              {hotel.priceNote}
            </Text>
          ) : null}
        </VStack>
      </Card.Body>

      {/* Footer */}
      <Card.Footer
        px={4}
        py={3}
        bg="gray.50"
        borderTopWidth="1px"
        borderColor="gray.100"
        gap={2}
      >
        {safeBookUrl ? (
          <Button
            asChild
            size="xs"
            variant="outline"
            bg="white"
            rounded="lg"
            flex="1"
          >
            <a href={safeBookUrl} target="_blank" rel="noopener noreferrer">
              ดูบน {getBookingSourceLabel(safeBookUrl)} ↗
            </a>
          </Button>
        ) : (
          <Button
            size="xs"
            variant="outline"
            bg="white"
            rounded="lg"
            flex="1"
            onClick={() => onOpenEdit(hotel)}
          >
            + เพิ่มรูป / ลิงก์ / ราคา
          </Button>
        )}

        <Button
          size="xs"
          variant="outline"
          bg="white"
          rounded="lg"
          onClick={() => onOpenEdit(hotel)}
        >
          แก้ไข
        </Button>

        <Button
          size="xs"
          variant="subtle"
          colorPalette="red"
          rounded="lg"
          aria-label={`ลบที่พัก ${hotel.name}`}
          onClick={() => onDeleteHotel(hotel)}
        >
          ลบ
        </Button>
      </Card.Footer>
    </Card.Root>
  );
}
