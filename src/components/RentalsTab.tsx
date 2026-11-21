'use client';

import { useMemo, useState } from 'react';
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
    <div className="panel-inner">
      {/* Header & Add Car Rental */}
      <div className="infographic-panel">
        <div className="panel-header">
          <div>
            <h2 className="section-heading">เปรียบเทียบรถเช่าพร้อมคนขับ เที่ยวอุทยานเฉิงตู</h2>
            <p className="section-desc">
              ข้อมูลผู้ให้บริการรถเช่า สี่ดรุณี • ปี้เผิงโกว • ตูเจียงเยี่ยน • ซีหลิง พร้อมตัวคำนวณต้นทุนต่อคน
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={onOpenAddRental}>
            <span aria-hidden="true">+</span> เพิ่มข้อมูลรถเช่า
          </button>
        </div>

        <search className="search-field-wrap" style={{ maxInlineSize: '460px' }}>
          <label className="control-label" htmlFor="rental-search-input">
            ค้นหาผู้ให้บริการรถเช่า / เส้นทาง
          </label>
          <div className="input-icon-wrap">
            <svg
              className="input-icon"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="search"
              id="rental-search-input"
              className="text-input input-with-icon"
              placeholder="ค้นหา เช่น 101 ways, หมาล่าติดล้อ, MNB, ซีหลิง..."
              autoCorrect="off"
              spellCheck={false}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </search>
      </div>

      {/* Real-time Simulator + Bar Chart */}
      <div className="infographic-panel">
        <div className="panel-header">
          <div>
            <h3 className="section-heading">เครื่องมือจำลองคำนวณงบรถเช่าแบบ Real-time</h3>
            <p className="section-desc">
              ปรับจำนวนผู้เดินทาง จำนวนวัน และอัตราแลกเปลี่ยน เพื่อเปรียบเทียบราคารวมและค่าใช้จ่ายต่อคน
            </p>
          </div>
        </div>

        <div className="sim-controls">
          <div className="field">
            <label htmlFor="sim-pax">จำนวนผู้เดินทาง (คน)</label>
            <input
              type="number"
              id="sim-pax"
              className="text-input"
              value={sim.pax}
              min={1}
              max={20}
              onChange={(e) => {
                const v = Math.max(1, parseInt(e.target.value, 10) || 1);
                onUpdateSim({ ...sim, pax: v });
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="sim-days">จำนวนวันเช่า (วัน)</label>
            <input
              type="number"
              id="sim-days"
              className="text-input"
              value={sim.days}
              min={1}
              max={14}
              onChange={(e) => {
                const v = Math.max(1, parseInt(e.target.value, 10) || 1);
                onUpdateSim({ ...sim, days: v });
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="sim-rate">อัตราแลกเปลี่ยน (บาท / 1 หยวน)</label>
            <input
              type="number"
              id="sim-rate"
              className="text-input"
              value={sim.rate}
              step={0.1}
              min={3.5}
              max={7.0}
              onChange={(e) => {
                const v = Math.max(1, parseFloat(e.target.value) || 5.0);
                onUpdateSim({ ...sim, rate: v });
              }}
            />
          </div>
        </div>

        <div className="sim-bars">
          {simResults.map((item) => {
            const pct = Math.max(10, Math.round((item.totalThb / maxTotalThb) * 100));
            const isPerPerson = item.rental.pricingUnit === 'per_person';
            return (
              <div key={item.rental.id} className="sim-bar-row">
                <div className="sim-bar-meta">
                  <span style={{ color: item.rental.color || '#0f766e' }}>
                    {item.rental.name} (
                    {item.rental.currency === 'CNY'
                      ? `${item.totalNative.toLocaleString()} หยวน`
                      : `${item.totalThb.toLocaleString()} บ.`}
                    {isPerPerson ? ' • ต่อคน' : ''})
                  </span>
                  <span>
                    รวม ~{item.totalThb.toLocaleString()} บ. • ตกคนละ{' '}
                    {item.perPaxThb.toLocaleString()} บ.
                  </span>
                </div>
                <div className="sim-bar-track">
                  <div
                    className="sim-bar-fill"
                    style={{
                      inlineSize: `${pct}%`,
                      backgroundColor: item.rental.color || '#0d9488',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Car Rental Cards */}
      <div className="two-col-grid">
        {filteredRentals.map((r) => {
          const calc = computeRentalCosts(r, pax, days, rate);
          const safeLink = safeExternalUrl(r.link);
          const isPerPerson = r.pricingUnit === 'per_person';
          return (
            <article
              key={r.id}
              className="vendor-card"
              style={{
                ['--vendor-border' as string]: r.color || '#0d9488',
                ['--vendor-badge-bg' as string]: r.color || '#0f766e',
                ['--vendor-soft' as string]: r.soft || '#f8fafc',
                ['--vendor-accent' as string]: r.color || '#0f766e',
              }}
            >
              <span className="vendor-badge">{r.badge || 'ผู้ให้บริการรถเช่า'}</span>
              <div>
                <h3 className="card-title">{r.name}</h3>
                <div className="hint">
                  {r.vehicle || 'รถเช่าพร้อมคนขับ'} • {r.route || ''}
                </div>
              </div>

              <div className="vendor-price-box">
                <div className="vendor-price-big">
                  ~{calc.totalThb.toLocaleString()} บาท ({isPerPerson ? `${pax} คน` : `${days} วัน`})
                </div>
                <div className="price-note">
                  เฉลี่ยคนละ {calc.perPaxThb.toLocaleString()} บ. ({pax} คน) •{' '}
                  {r.packageLabel || ''}
                </div>
              </div>

              <ul className="vendor-list">
                <li>
                  • น้ำมัน/จอดรถ: {r.fuelIncluded || 'ไม่ระบุ'} | ทางด่วน:{' '}
                  {r.tollIncluded || 'ไม่ระบุ'}
                </li>
                <li>
                  • คนขับ: {r.driverIncluded || 'ไม่ระบุ'} | เวลา: {r.hours || 'ไม่ระบุ'}
                </li>
                <li>• หมายเหตุ: {r.notes ? r.notes.replace(/^⚠️\s*/, 'ข้อควรระวัง: ') : '-'}</li>
              </ul>

              <div className="toolbar-actions" style={{ marginBlockStart: 'auto' }}>
                {safeLink ? (
                  <a
                    href={safeLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    ลิงก์ผู้ให้บริการ ↗
                  </a>
                ) : null}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onOpenEditRental(r)}
                >
                  แก้ไข
                </button>
                <button
                  type="button"
                  className="btn btn-danger-soft btn-sm"
                  onClick={() => onDeleteRental(r)}
                >
                  ลบ
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Comparison Matrix Table */}
      <div className="infographic-panel">
        <div className="panel-header">
          <div>
            <h3 className="section-heading">ตารางเปรียบเทียบเงื่อนไขรถเช่าแบบละเอียด</h3>
            <p className="section-desc">
              เช็กความครอบคลุมเรื่องน้ำมัน ค่าทางด่วน ที่จอดรถ และที่พักคนขับก่อนตัดสินใจจอง
            </p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ผู้ให้บริการ</th>
                <th>ประเภทรถ</th>
                <th>ราคาเริ่มต้น</th>
                <th>เส้นทางหลัก</th>
                <th>เวลาใช้งาน</th>
                <th>น้ำมัน / จอดรถ</th>
                <th>ทางด่วน</th>
                <th>อาหาร / ที่พักคนขับ</th>
              </tr>
            </thead>
            <tbody>
              {filteredRentals.map((r) => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 700, color: r.color || 'var(--ink)' }}>{r.name}</td>
                  <td>{r.vehicle || '-'}</td>
                  <td>
                    {r.packageLabel ||
                      `${Math.round(r.dailyRate).toLocaleString()} ${r.currency}/${
                        r.pricingUnit === 'per_person' ? 'คน' : 'วัน'
                      }`}
                  </td>
                  <td>{r.route || '-'}</td>
                  <td>{r.hours || '-'}</td>
                  <td>{r.fuelIncluded || '-'}</td>
                  <td>{r.tollIncluded || '-'}</td>
                  <td>{r.driverIncluded || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pre-Booking Checklist */}
      <div className="infographic-panel">
        <div className="panel-header">
          <div>
            <h3 className="section-heading">Checklist ก่อนโอนมัดจำรถเช่า</h3>
            <p className="section-desc">
              ติ๊กตรวจสอบรายการสำคัญก่อนทำสัญญา (บันทึกสถานะอัตโนมัติในเบราว์เซอร์)
            </p>
          </div>
        </div>
        <div className="checklist-grid">
          {checklist.map((item) => (
            <label key={item.id} className="check-item">
              <input
                type="checkbox"
                checked={Boolean(item.done)}
                onChange={(e) => onToggleChecklist(item.id, e.target.checked)}
              />
              <span
                style={{
                  fontSize: '0.84rem',
                  textDecoration: item.done ? 'line-through' : 'none',
                }}
              >
                {item.text}
              </span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
