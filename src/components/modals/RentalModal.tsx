'use client';

import { useRef, useState } from 'react';
import { CloseIcon, ErrorIcon } from '@/components/Icons';
import { ModalDialog } from '@/components/ModalDialog';
import { useAccessibleFormValidation } from '@/lib/formValidation';
import type { CurrencyCode, RentalItem, RentalPricingUnit } from '@/types/trip';

export interface RentalFormValues {
  id?: string;
  name: string;
  vehicle: string;
  currency: CurrencyCode;
  pricingUnit: RentalPricingUnit;
  dailyRate: number;
  hours: string;
  route: string;
  fuelIncluded: string;
  tollIncluded: string;
  driverIncluded: string;
  notes: string;
  link: string;
}

interface RentalModalProps {
  open: boolean;
  rental: RentalItem | null;
  onSave: (values: RentalFormValues) => void;
  onClose: () => void;
}

interface RentalFormBodyProps {
  rental: RentalItem | null;
  onSave: (values: RentalFormValues) => void;
  onClose: () => void;
}

function RentalFormBody({ rental, onSave, onClose }: RentalFormBodyProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const { syncFieldAria } = useAccessibleFormValidation(formRef);

  const [name, setName] = useState(rental ? rental.name : '');
  const [vehicle, setVehicle] = useState(rental ? rental.vehicle || '' : '');
  const [currency, setCurrency] = useState<CurrencyCode>(rental ? rental.currency || 'THB' : 'THB');
  const [pricingUnit, setPricingUnit] = useState<RentalPricingUnit>(
    rental?.pricingUnit === 'per_person' ? 'per_person' : 'per_day',
  );
  const [dailyRate, setDailyRate] = useState(rental ? String(rental.dailyRate) : '');
  const [hours, setHours] = useState(rental ? rental.hours || '' : '');
  const [route, setRoute] = useState(rental ? rental.route || '' : '');
  const [fuelIncluded, setFuelIncluded] = useState(rental ? rental.fuelIncluded || 'รวมแล้ว' : 'รวมแล้ว');
  const [tollIncluded, setTollIncluded] = useState(rental ? rental.tollIncluded || 'รวมแล้ว' : 'รวมแล้ว');
  const [driverIncluded, setDriverIncluded] = useState(
    rental ? rental.driverIncluded || 'รวมอาหาร+ที่พักคนขับ' : 'รวมอาหาร+ที่พักคนขับ',
  );
  const [notes, setNotes] = useState(rental ? rental.notes || '' : '');
  const [link, setLink] = useState(rental ? rental.link || '' : '');

  const isPerPerson = pricingUnit === 'per_person';

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = formRef.current;
    if (!form) return;

    if (!form.checkValidity()) {
      const firstInvalid = form.querySelector(':invalid') as HTMLElement | null;
      if (firstInvalid) {
        firstInvalid.focus();
        if (
          firstInvalid instanceof HTMLInputElement ||
          firstInvalid instanceof HTMLSelectElement ||
          firstInvalid instanceof HTMLTextAreaElement
        ) {
          syncFieldAria(firstInvalid, false, true);
        }
      }
      return;
    }

    onSave({
      id: rental?.id,
      name: name.trim(),
      vehicle: vehicle.trim() || 'รถเช่าพร้อมคนขับ',
      currency,
      pricingUnit,
      dailyRate: Number(dailyRate),
      hours: hours.trim(),
      route: route.trim(),
      fuelIncluded,
      tollIncluded,
      driverIncluded,
      notes: notes.trim(),
      link: link.trim(),
    });
  };

  return (
    <form ref={formRef} noValidate onSubmit={handleSubmit}>
      <div className="dialog-body">
        <div className="form-grid">
          <div className="field field-full">
            <label htmlFor="rental-name-input">
              ชื่อผู้ให้บริการ / เพจ <span className="req-mark" aria-hidden="true">*</span>
            </label>
            <input
              type="text"
              id="rental-name-input"
              name="name"
              className="text-input"
              required
              autoFocus
              placeholder="เช่น เฉิงตู Private Van"
              data-error="rental-name-error"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <div id="rental-name-error" className="error-msg">
              <ErrorIcon /> กรุณากรอกชื่อผู้ให้บริการรถเช่า
            </div>
          </div>

          <div className="field">
            <label htmlFor="rental-vehicle-input">ประเภทรถ / จำนวนที่นั่ง</label>
            <input
              type="text"
              id="rental-vehicle-input"
              name="vehicle"
              className="text-input"
              placeholder="เช่น รถตู้ 9 ที่นั่ง"
              value={vehicle}
              onChange={(e) => setVehicle(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="rental-currency-select">สกุลเงินที่คิด</label>
            <select
              id="rental-currency-select"
              name="currency"
              className="select-input"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            >
              <option value="THB">บาท (THB)</option>
              <option value="CNY">หยวน (CNY)</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="rental-pricing-unit-select">รูปแบบการคิดราคา</label>
            <select
              id="rental-pricing-unit-select"
              name="pricingUnit"
              className="select-input"
              value={pricingUnit}
              onChange={(e) => setPricingUnit(e.target.value as RentalPricingUnit)}
            >
              <option value="per_day">ต่อวัน (เหมาคัน/วัน)</option>
              <option value="per_person">ต่อคน (ราคา/คน)</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="rental-rate-input">
              {isPerPerson
                ? 'ราคาต่อคน (ตัวเลขสำหรับคำนวณ)'
                : 'ราคาต่อวัน (ตัวเลขสำหรับคำนวณ)'}{' '}
              <span className="req-mark" aria-hidden="true">*</span>
            </label>
            <input
              type="number"
              id="rental-rate-input"
              name="dailyRate"
              className="text-input"
              required
              min={1}
              step="any"
              inputMode="decimal"
              placeholder={isPerPerson ? 'เช่น 2500 หรือ 500' : 'เช่น 6500 หรือ 1350'}
              data-error="rental-rate-error"
              value={dailyRate}
              onChange={(e) => setDailyRate(e.target.value)}
            />
            <div id="rental-rate-error" className="error-msg">
              <ErrorIcon />{' '}
              {isPerPerson
                ? 'กรุณากรอกราคาต่อคนเป็นตัวเลข'
                : 'กรุณากรอกราคาต่อวันเป็นตัวเลข'}
            </div>
          </div>

          <div className="field">
            <label htmlFor="rental-hours-input">เวลาใช้งาน/วัน &amp; OT</label>
            <input
              type="text"
              id="rental-hours-input"
              name="hours"
              className="text-input"
              placeholder="เช่น 10-12 ชม./วัน"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="rental-route-input">เส้นทางหลัก</label>
            <input
              type="text"
              id="rental-route-input"
              name="route"
              className="text-input"
              placeholder="เช่น สี่ดรุณี + ปี้เผิงโกว + ตูเจียงเยี่ยน"
              value={route}
              onChange={(e) => setRoute(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="rental-fuel-select">น้ำมัน &amp; ที่จอดรถ</label>
            <select
              id="rental-fuel-select"
              name="fuelIncluded"
              className="select-input"
              value={fuelIncluded}
              onChange={(e) => setFuelIncluded(e.target.value)}
            >
              <option value="รวมแล้ว">รวมแล้ว</option>
              <option value="ไม่รวม">ไม่รวม</option>
              <option value="ไม่ระบุ">ไม่ระบุ</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="rental-toll-select">ค่าทางด่วน</label>
            <select
              id="rental-toll-select"
              name="tollIncluded"
              className="select-input"
              value={tollIncluded}
              onChange={(e) => setTollIncluded(e.target.value)}
            >
              <option value="รวมแล้ว">รวมแล้ว</option>
              <option value="ไม่รวม">ไม่รวม</option>
              <option value="ไม่ระบุ">ไม่ระบุ</option>
            </select>
          </div>

          <div className="field field-full">
            <label htmlFor="rental-driver-select">อาหาร &amp; ที่พักคนขับ</label>
            <select
              id="rental-driver-select"
              name="driverIncluded"
              className="select-input"
              value={driverIncluded}
              onChange={(e) => setDriverIncluded(e.target.value)}
            >
              <option value="รวมอาหาร+ที่พักคนขับ">รวมอาหาร+ที่พักคนขับ</option>
              <option value="ไม่รวม">ไม่รวม</option>
              <option value="ไม่ระบุ">ไม่ระบุ</option>
            </select>
          </div>

          <div className="field field-full">
            <label htmlFor="rental-notes-input">จุดเด่น / ข้อควรระวัง</label>
            <textarea
              id="rental-notes-input"
              name="notes"
              className="textarea-input"
              rows={2}
              placeholder="เช่น แถมออกซิเจน + น้ำแร่ หรือ ไม่รวมทิป"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="field field-full">
            <label htmlFor="rental-link-input">ลิงก์ติดต่อ / เพจ</label>
            <input
              type="url"
              id="rental-link-input"
              name="link"
              className="text-input"
              placeholder="https://..."
              autoCorrect="off"
              spellCheck={false}
              data-error="rental-link-error"
              value={link}
              onChange={(e) => setLink(e.target.value)}
            />
            <div id="rental-link-error" className="error-msg">
              <ErrorIcon /> กรุณากรอก URL ให้ถูกต้อง
            </div>
          </div>
        </div>
      </div>

      <div className="dialog-footer">
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          ยกเลิก
        </button>
        <button type="submit" className="btn btn-primary">
          บันทึกข้อมูลรถเช่า
        </button>
      </div>
    </form>
  );
}

export function RentalModal({ open, rental, onSave, onClose }: RentalModalProps) {
  return (
    <ModalDialog open={open} labelledBy="rental-dialog-title" onClose={onClose}>
      <div className="dialog-header">
        <h2 id="rental-dialog-title" className="dialog-title">
          {rental ? 'แก้ไขข้อมูลรถเช่า' : 'เพิ่มข้อมูลรถเช่าใหม่'}
        </h2>
        <button
          type="button"
          className="dialog-close-btn"
          aria-label="ปิดหน้าต่าง"
          onClick={onClose}
        >
          <CloseIcon />
        </button>
      </div>
      {open ? (
        <RentalFormBody
          key={rental?.id || 'new-rental'}
          rental={rental}
          onSave={onSave}
          onClose={onClose}
        />
      ) : null}
    </ModalDialog>
  );
}
