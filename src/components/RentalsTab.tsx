'use client';

import { useMemo, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Card,
  chakra,
  Checkbox,
  Flex,
  Heading,
  HStack,
  Input,
  SimpleGrid,
  Table,
  Text,
  VStack,
} from '@chakra-ui/react';
import { computeRentalCosts, safeExternalUrl } from '@/lib/tripUtils';
import type { ChecklistItem, RentalItem, SimConfig } from '@/types/trip';

interface RentalsTabProps {
  rentals: RentalItem[];
  checklist: ChecklistItem[];
  sim: SimConfig;
  onUpdateSim: (nextSim: SimConfig) => void;
  onToggleChecklist: (id: string, done: boolean) => void;
  onOpenAddRental: () => void;
  onOpenEditRental: (rental: RentalItem) => void;
  onDeleteRental: (rental: RentalItem) => void;
}

export function RentalsTab({
  rentals,
  checklist,
  sim,
  onUpdateSim,
  onToggleChecklist,
  onOpenAddRental,
  onOpenEditRental,
  onDeleteRental,
}: RentalsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const pax = Math.max(1, Number.isFinite(sim.pax) ? Math.trunc(sim.pax) : 6);
  const days = Math.max(1, Number.isFinite(sim.days) ? Math.trunc(sim.days) : 3);
  const rate = Math.max(1, Number.isFinite(sim.rate) ? sim.rate : 5.0);

  const filteredRentals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rentals;
    return rentals.filter((r) => {
      const hay = `${r.name} ${r.vehicle} ${r.route} ${r.notes} ${r.badge}`.toLowerCase();
      return hay.includes(q);
    });
  }, [rentals, searchQuery]);

  const simResults = useMemo(() => {
    return filteredRentals
      .map((r) => ({ rental: r, ...computeRentalCosts(r, pax, days, rate) }))
      .sort((a, b) => a.totalThb - b.totalThb);
  }, [filteredRentals, pax, days, rate]);

  const maxTotalThb = Math.max(1, ...simResults.map((s) => s.totalThb));

  return (
    <VStack align="stretch" gap={5}>
      {/* Header & Add Car Rental */}
      <Card.Root bg="white" rounded="2xl" borderWidth="1px" borderColor="gray.200" shadow="xs">
        <Card.Body p={{ base: 4, md: 5 }} gap={4}>
          <Flex justify="space-between" align="flex-start" wrap="wrap" gap={3}>
            <Box>
              <Heading as="h2" size="md" fontWeight="bold" color="gray.900">
                เปรียบเทียบรถเช่าพร้อมคนขับ เที่ยวอุทยานเฉิงตู
              </Heading>
              <Text fontSize="sm" color="gray.600" mt={1}>
                ข้อมูลผู้ให้บริการรถเช่า สี่ดรุณี • ปี้เผิงโกว • ตูเจียงเยี่ยน • ซีหลิง พร้อมตัวคำนวณต้นทุนต่อคน
              </Text>
            </Box>
            <Button
              bg="jade.700"
              color="white"
              _hover={{ bg: 'jade.800' }}
              rounded="lg"
              size="md"
              onClick={onOpenAddRental}
            >
              <Text as="span" aria-hidden="true">
                +
              </Text>
              เพิ่มข้อมูลรถเช่า
            </Button>
          </Flex>

          <Box as="search" maxW="460px">
            <chakra.label
              htmlFor="rental-search-input"
              display="block"
              fontSize="xs"
              fontWeight="bold"
              color="gray.700"
              mb={1.5}
            >
              ค้นหาผู้ให้บริการรถเช่า / เส้นทาง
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
                id="rental-search-input"
                pl={9}
                bg="gray.50"
                borderColor="gray.300"
                rounded="lg"
                placeholder="ค้นหา เช่น 101 ways, หมาล่าติดล้อ, MNB, ซีหลิง..."
                autoCorrect="off"
                spellCheck={false}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </Box>
          </Box>
        </Card.Body>
      </Card.Root>

      {/* Real-time Simulator + Bar Chart */}
      <Card.Root bg="white" rounded="2xl" borderWidth="1px" borderColor="gray.200" shadow="xs">
        <Card.Body p={{ base: 4, md: 5 }} gap={4}>
          <Box>
            <Heading as="h3" size="md" fontWeight="bold" color="gray.900">
              เครื่องมือจำลองคำนวณงบรถเช่าแบบ Real-time
            </Heading>
            <Text fontSize="sm" color="gray.600" mt={1}>
              ปรับจำนวนผู้เดินทาง จำนวนวัน และอัตราแลกเปลี่ยน เพื่อเปรียบเทียบราคารวมและค่าใช้จ่ายต่อคน
            </Text>
          </Box>

          <SimpleGrid columns={{ base: 1, sm: 3 }} gap={3.5}>
            <Box>
              <chakra.label
                htmlFor="sim-pax"
                display="block"
                fontSize="xs"
                fontWeight="bold"
                color="gray.700"
                mb={1.5}
              >
                จำนวนผู้เดินทาง (คน)
              </chakra.label>
              <Input
                type="number"
                id="sim-pax"
                bg="gray.50"
                borderColor="gray.300"
                rounded="lg"
                value={sim.pax}
                min={1}
                max={20}
                onChange={(e) => {
                  const v = Math.max(1, parseInt(e.target.value, 10) || 1);
                  onUpdateSim({ ...sim, pax: v });
                }}
              />
            </Box>

            <Box>
              <chakra.label
                htmlFor="sim-days"
                display="block"
                fontSize="xs"
                fontWeight="bold"
                color="gray.700"
                mb={1.5}
              >
                จำนวนวันเช่า (วัน)
              </chakra.label>
              <Input
                type="number"
                id="sim-days"
                bg="gray.50"
                borderColor="gray.300"
                rounded="lg"
                value={sim.days}
                min={1}
                max={14}
                onChange={(e) => {
                  const v = Math.max(1, parseInt(e.target.value, 10) || 1);
                  onUpdateSim({ ...sim, days: v });
                }}
              />
            </Box>

            <Box>
              <chakra.label
                htmlFor="sim-rate"
                display="block"
                fontSize="xs"
                fontWeight="bold"
                color="gray.700"
                mb={1.5}
              >
                อัตราแลกเปลี่ยน (บาท / 1 หยวน)
              </chakra.label>
              <Input
                type="number"
                id="sim-rate"
                bg="gray.50"
                borderColor="gray.300"
                rounded="lg"
                value={sim.rate}
                step={0.1}
                min={3.5}
                max={7.0}
                onChange={(e) => {
                  const v = Math.max(1, parseFloat(e.target.value) || 5.0);
                  onUpdateSim({ ...sim, rate: v });
                }}
              />
            </Box>
          </SimpleGrid>

          <VStack align="stretch" gap={3} pt={1}>
            {simResults.map((item) => {
              const pct = Math.max(10, Math.round((item.totalThb / maxTotalThb) * 100));
              const isPerPerson = item.rental.pricingUnit === 'per_person';
              return (
                <Box key={item.rental.id}>
                  <Flex justify="space-between" wrap="wrap" gap={1.5} mb={1} fontSize="xs">
                    <Text fontWeight="bold" style={{ color: item.rental.color || '#0f766e' }}>
                      {item.rental.name} (
                      {item.rental.currency === 'CNY'
                        ? `${item.totalNative.toLocaleString()} หยวน`
                        : `${item.totalThb.toLocaleString()} บ.`}
                      {isPerPerson ? ' • ต่อคน' : ''})
                    </Text>
                    <Text fontWeight="semibold" color="gray.700">
                      รวม ~{item.totalThb.toLocaleString()} บ. • ตกคนละ{' '}
                      {item.perPaxThb.toLocaleString()} บ.
                    </Text>
                  </Flex>
                  <Box h="10px" w="100%" bg="gray.100" rounded="full" overflow="hidden">
                    <Box
                      h="100%"
                      rounded="full"
                      transition="width 0.25s ease"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: item.rental.color || '#0d9488',
                      }}
                    />
                  </Box>
                </Box>
              );
            })}
          </VStack>
        </Card.Body>
      </Card.Root>

      {/* Car Rental Cards */}
      <SimpleGrid columns={{ base: 1, lg: 2 }} gap={4}>
        {filteredRentals.map((r) => {
          const calc = computeRentalCosts(r, pax, days, rate);
          const safeLink = safeExternalUrl(r.link);
          const isPerPerson = r.pricingUnit === 'per_person';
          const accentColor = r.color || '#0d9488';
          return (
            <Card.Root
              key={r.id}
              as="article"
              bg="white"
              rounded="2xl"
              borderWidth="1px"
              borderColor="gray.200"
              borderTopWidth="4px"
              shadow="xs"
              display="flex"
              flexDirection="column"
              style={{ borderTopColor: accentColor }}
            >
              <Card.Body p={5} gap={3} flex="1" display="flex" flexDirection="column">
                <Box>
                  <Badge
                    px={2.5}
                    py={0.5}
                    rounded="full"
                    color="white"
                    fontSize="2xs"
                    fontWeight="bold"
                    mb={2}
                    style={{ backgroundColor: accentColor }}
                  >
                    {r.badge || 'ผู้ให้บริการรถเช่า'}
                  </Badge>
                  <Heading as="h3" size="md" fontWeight="bold" color="gray.900">
                    {r.name}
                  </Heading>
                  <Text fontSize="xs" color="gray.500" mt={0.5}>
                    {r.vehicle || 'รถเช่าพร้อมคนขับ'} • {r.route || ''}
                  </Text>
                </Box>

                <Box
                  p={3.5}
                  rounded="xl"
                  borderWidth="1px"
                  borderColor="gray.200"
                  style={{ backgroundColor: r.soft || '#f8fafc' }}
                >
                  <Text fontSize="xl" fontWeight="extrabold" style={{ color: accentColor }}>
                    ~{calc.totalThb.toLocaleString()} บาท ({isPerPerson ? `${pax} คน` : `${days} วัน`})
                  </Text>
                  <Text fontSize="xs" color="gray.600" mt={0.5}>
                    เฉลี่ยคนละ {calc.perPaxThb.toLocaleString()} บ. ({pax} คน) •{' '}
                    {r.packageLabel || ''}
                  </Text>
                </Box>

                <VStack align="stretch" gap={1.5} fontSize="xs" color="gray.700">
                  <Text>
                    • น้ำมัน/จอดรถ: {r.fuelIncluded || 'ไม่ระบุ'} | ทางด่วน:{' '}
                    {r.tollIncluded || 'ไม่ระบุ'}
                  </Text>
                  <Text>
                    • คนขับ: {r.driverIncluded || 'ไม่ระบุ'} | เวลา: {r.hours || 'ไม่ระบุ'}
                  </Text>
                  <Text>
                    • หมายเหตุ: {r.notes ? r.notes.replace(/^⚠️\s*/, 'ข้อควรระวัง: ') : '-'}
                  </Text>
                </VStack>

                <HStack gap={2} mt="auto" pt={2} flexWrap="wrap">
                  {safeLink ? (
                    <Button asChild size="xs" variant="outline" rounded="lg">
                      <a href={safeLink} target="_blank" rel="noopener noreferrer">
                        ลิงก์ผู้ให้บริการ ↗
                      </a>
                    </Button>
                  ) : null}
                  <Button
                    size="xs"
                    variant="outline"
                    rounded="lg"
                    onClick={() => onOpenEditRental(r)}
                  >
                    แก้ไข
                  </Button>
                  <Button
                    size="xs"
                    variant="subtle"
                    colorPalette="red"
                    rounded="lg"
                    onClick={() => onDeleteRental(r)}
                  >
                    ลบ
                  </Button>
                </HStack>
              </Card.Body>
            </Card.Root>
          );
        })}
      </SimpleGrid>

      {/* Comparison Matrix Table */}
      <Card.Root bg="white" rounded="2xl" borderWidth="1px" borderColor="gray.200" shadow="xs">
        <Card.Body p={{ base: 4, md: 5 }} gap={4}>
          <Box>
            <Heading as="h3" size="md" fontWeight="bold" color="gray.900">
              ตารางเปรียบเทียบเงื่อนไขรถเช่าแบบละเอียด
            </Heading>
            <Text fontSize="sm" color="gray.600" mt={1}>
              เช็กความครอบคลุมเรื่องน้ำมัน ค่าทางด่วน ที่จอดรถ และที่พักคนขับก่อนตัดสินใจจอง
            </Text>
          </Box>

          <Table.ScrollArea borderWidth="1px" borderColor="gray.200" rounded="xl">
            <Table.Root size="sm" variant="outline" striped>
              <Table.Header bg="gray.50">
                <Table.Row>
                  <Table.ColumnHeader fontWeight="bold">ผู้ให้บริการ</Table.ColumnHeader>
                  <Table.ColumnHeader fontWeight="bold">ประเภทรถ</Table.ColumnHeader>
                  <Table.ColumnHeader fontWeight="bold">ราคาเริ่มต้น</Table.ColumnHeader>
                  <Table.ColumnHeader fontWeight="bold">เส้นทางหลัก</Table.ColumnHeader>
                  <Table.ColumnHeader fontWeight="bold">เวลาใช้งาน</Table.ColumnHeader>
                  <Table.ColumnHeader fontWeight="bold">น้ำมัน / จอดรถ</Table.ColumnHeader>
                  <Table.ColumnHeader fontWeight="bold">ทางด่วน</Table.ColumnHeader>
                  <Table.ColumnHeader fontWeight="bold">อาหาร / ที่พักคนขับ</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {filteredRentals.map((r) => (
                  <Table.Row key={r.id}>
                    <Table.Cell fontWeight="bold" style={{ color: r.color || '#0f172a' }}>
                      {r.name}
                    </Table.Cell>
                    <Table.Cell>{r.vehicle || '-'}</Table.Cell>
                    <Table.Cell>
                      {r.packageLabel ||
                        `${Math.round(r.dailyRate).toLocaleString()} ${r.currency}/${
                          r.pricingUnit === 'per_person' ? 'คน' : 'วัน'
                        }`}
                    </Table.Cell>
                    <Table.Cell>{r.route || '-'}</Table.Cell>
                    <Table.Cell>{r.hours || '-'}</Table.Cell>
                    <Table.Cell>{r.fuelIncluded || '-'}</Table.Cell>
                    <Table.Cell>{r.tollIncluded || '-'}</Table.Cell>
                    <Table.Cell>{r.driverIncluded || '-'}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Table.ScrollArea>
        </Card.Body>
      </Card.Root>

      {/* Pre-Booking Checklist */}
      <Card.Root bg="white" rounded="2xl" borderWidth="1px" borderColor="gray.200" shadow="xs">
        <Card.Body p={{ base: 4, md: 5 }} gap={4}>
          <Box>
            <Heading as="h3" size="md" fontWeight="bold" color="gray.900">
              Checklist ก่อนโอนมัดจำรถเช่า
            </Heading>
            <Text fontSize="sm" color="gray.600" mt={1}>
              ติ๊กตรวจสอบรายการสำคัญก่อนทำสัญญา (บันทึกสถานะอัตโนมัติในเบราว์เซอร์)
            </Text>
          </Box>

          <SimpleGrid columns={{ base: 1, md: 2 }} gap={3}>
            {checklist.map((item) => (
              <Checkbox.Root
                key={item.id}
                checked={Boolean(item.done)}
                onCheckedChange={(details) => onToggleChecklist(item.id, Boolean(details.checked))}
                colorPalette="teal"
                p={3}
                rounded="xl"
                borderWidth="1px"
                borderColor={item.done ? 'teal.200' : 'gray.200'}
                bg={item.done ? 'teal.50' : 'gray.50'}
                cursor="pointer"
              >
                <Checkbox.HiddenInput />
                <Checkbox.Control />
                <Checkbox.Label
                  fontSize="sm"
                  color={item.done ? 'gray.500' : 'gray.800'}
                  textDecoration={item.done ? 'line-through' : 'none'}
                >
                  {item.text}
                </Checkbox.Label>
              </Checkbox.Root>
            ))}
          </SimpleGrid>
        </Card.Body>
      </Card.Root>
    </VStack>
  );
}
