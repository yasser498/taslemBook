import React, { useState, useEffect, useRef } from 'react';
import { db, dbService } from '../services/db';
import JsBarcode from 'jsbarcode';
import { QRCodeSVG } from 'qrcode.react';
import { Printer, Filter } from 'lucide-react';

function BarcodeImage({ value }) {
  const canvasRef = useRef(null);
  
  useEffect(() => {
    if (canvasRef.current && value) {
      JsBarcode(canvasRef.current, String(value), {
        format: "CODE128",
        width: 1.5,
        height: 40,
        displayValue: true,
        fontSize: 12,
        margin: 5,
        font: "Arial",
        textMargin: 4
      });
    }
  }, [value]);

  return <canvas ref={canvasRef} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />;
}

export default function PrintBarcodes() {
  const [students, setStudents] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [gradeFilter, setGradeFilter] = useState('');

  useEffect(() => {
    loadStudents();
  }, []);

  const loadStudents = async () => {
    try {
      const year = await dbService.getActiveYear();
      if (!year) return;
      
      const res = await db.students.where('academic_year_id').equals(year.id).toArray();
      // Exclude students who are marked as is_excluded
      const activeStudents = res.filter(s => !s.is_excluded);
      setStudents(activeStudents);
      setFiltered([]); // default empty to save performance
    } catch (e) { console.error(e); }
  };

  const handleFilter = (grade) => {
    setGradeFilter(grade);
    if (grade === 'الكل') {
       if (window.confirm('تحذير: عرض جميع الطلاب قد يسبب بطء في المتصفح. هل تريد المتابعة؟')) {
          setFiltered(students);
       } else {
          setGradeFilter('');
       }
    } else {
       setFiltered(students.filter(s => s.grade === grade));
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Group by Grade and Class
  const groupedStudents = filtered.reduce((acc, student) => {
    const key = `${student.grade}-${student.class_name}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(student);
    return acc;
  }, {});

  // Chunk into pages of 21
  const chunkArray = (arr, size) => {
    const chunks = [];
    for (let i = 0; i < arr.length; i += size) {
      chunks.push(arr.slice(i, i + size));
    }
    return chunks;
  };

  const pages = [];
  Object.keys(groupedStudents).forEach(key => {
    const classStudents = groupedStudents[key];
    const classChunks = chunkArray(classStudents, 21);
    pages.push(...classChunks);
  });

  return (
    <div className="animate-slide-up">
      <div className="d-print-none mb-4">
        <h2 className="fw-bold mb-1">طباعة ملصقات الباركود</h2>
        <p className="text-muted m-0">21 ملصق في كل ورقة (A4) - كل فصل في ورقة مستقلة</p>
      </div>

      <div className="glass-panel p-4 mb-4 d-print-none">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <Filter className="text-primary me-2" />
              <button className={`btn rounded-pill ${gradeFilter === 'الكل' ? 'btn-primary-custom' : 'btn-outline-secondary'}`} onClick={() => handleFilter('الكل')}>الكل</button>
              {Array.from(new Set(students.map(s => s.grade))).filter(Boolean).map(g => (
                <button key={g} className={`btn rounded-pill ${gradeFilter === g ? 'btn-primary-custom' : 'btn-outline-secondary'}`} onClick={() => handleFilter(g)}>{g}</button>
              ))}
            </div>
            <button className="btn btn-primary-custom d-flex align-items-center shadow-lg" onClick={handlePrint}>
              <Printer className="me-2" />
              طباعة {filtered.length} ملصق ({pages.length} ورقة)
            </button>
        </div>
      </div>

      {/* Print Layout */}
      {gradeFilter === '' ? (
        <div className="text-center mt-5 text-muted">
          <Printer size={64} className="mb-3 opacity-50" />
          <h5>الرجاء اختيار الصف لعرض ملصقات الباركود</h5>
          <p>تم إخفاء العرض التلقائي لجميع الطلاب لتسريع أداء الصفحة.</p>
        </div>
      ) : (
        <div className="print-area">
          {pages.map((pageStudents, pageIndex) => (
            <div key={pageIndex} className="a4-page">
            {pageStudents.map(student => (
              <div key={student.record_id} className="label-item">
                <div className="label-content">
                  <div className="label-header">
                    <div className="student-name text-truncate" title={student.name}>{student.name}</div>
                    <div className="student-info">{student.grade} - {student.class_name}</div>
                  </div>
                  <div className="label-barcode-area">
                     <BarcodeImage value={student.record_id} />
                  </div>
                  <div className="label-qr-area">
                     <QRCodeSVG value={student.record_id} size={28} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
      )}

      <style>{`
        @media print {
          body * { visibility: hidden; }
          .print-area, .print-area * { visibility: visible; }
          .print-area { position: absolute; left: 0; top: 0; width: 100%; margin: 0; padding: 0; }
          @page { size: A4 portrait; margin: 0; }
        }
        
        .a4-page {
          display: grid;
          grid-template-columns: repeat(3, 65mm);
          grid-template-rows: repeat(7, 37mm);
          width: 210mm;
          height: 297mm;
          margin: 0 auto;
          background: white;
          padding: 7mm 3.5mm;
          gap: 4mm 4mm;
          page-break-after: always;
          box-sizing: border-box;
          overflow: hidden;
        }

        .label-item {
          width: 65mm;
          height: 37mm;
          box-sizing: border-box;
        }

        .label-content {
          width: 100%;
          height: 100%;
          border: 1px solid #ddd;
          border-radius: 4px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-start;
          padding: 3mm;
          position: relative;
          background: #fff;
          color: #000;
        }

        .label-header {
          text-align: center;
          width: 100%;
        }

        .student-name {
          font-weight: bold;
          font-size: 11px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          margin-bottom: 2px;
          color: black;
        }

        .student-info {
          font-size: 9px;
          color: #333;
          font-weight: bold;
        }

        .label-barcode-area {
          flex-grow: 1;
          display: flex;
          align-items: flex-end;
          justify-content: center;
          width: 100%;
          overflow: hidden;
        }

        .label-qr-area {
          position: absolute;
          bottom: 2mm;
          right: 2mm;
        }
      `}</style>
    </div>
  );
}
