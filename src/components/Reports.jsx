import React, { useState, useEffect } from 'react';
import { db, dbService } from '../services/db';
import { Printer, Filter } from 'lucide-react';

export default function Reports() {
  const [data, setData] = useState([]);
  const [activeYear, setActiveYear] = useState(null);
  const [schoolInfo, setSchoolInfo] = useState({ name: '', dept: '' });
  
  const [filterStatus, setFilterStatus] = useState('الكل');
  const [filterGrade, setFilterGrade] = useState('الكل');
  const [filterClass, setFilterClass] = useState('الكل');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const year = await dbService.getActiveYear();
    setActiveYear(year);
    
    const sName = await dbService.getSetting('schoolName');
    const eDept = await dbService.getSetting('eduDept');
    setSchoolInfo({ name: sName, dept: eDept });

    if (!year) return;

    const allStudents = await db.students.where('academic_year_id').equals(year.id).toArray();
    const allDists = await db.distributions.where('academic_year_id').equals(year.id).toArray();

    const enriched = allStudents.map(student => {
      const dist = allDists.find(d => d.student_id === student.record_id);
      return {
        ...student,
        status: dist ? 'مستلم' : 'غير مستلم',
        timestamp: dist ? dist.timestamp : null,
        signature: dist ? dist.signature : null,
        missing_books: dist ? dist.missing_books : null
      };
    });

    setData(enriched);
  };

  const uniqueGrades = [...new Set(data.map(d => d.grade).filter(Boolean))].sort();
  const uniqueClasses = [...new Set(data.filter(d => filterGrade === 'الكل' || d.grade === filterGrade).map(d => d.class_name).filter(Boolean))].sort();

  const filteredData = data.filter(d => {
    const matchStatus = filterStatus === 'الكل' || d.status === filterStatus;
    const matchGrade = filterGrade === 'الكل' || d.grade === filterGrade;
    const matchClass = filterClass === 'الكل' || d.class_name === filterClass;
    return matchStatus && matchGrade && matchClass;
  });

  // Group by Grade and Class for separate pages
  const groupedData = filteredData.reduce((acc, student) => {
    const key = `${student.grade}|${student.class_name}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(student);
    return acc;
  }, {});

  const handlePrint = () => {
    window.print();
  };

  const getDynamicTitle = (groupData) => {
    const grade = groupData[0]?.grade || '';
    const className = groupData[0]?.class_name || '';
    let statusText = '';
    if (filterStatus === 'مستلم') statusText = 'المستلمين للكتب';
    else if (filterStatus === 'غير مستلم') statusText = 'الذين لم يستلموا الكتب';
    else statusText = 'وحالة تسليم الكتب';

    return `تقرير الطلاب ${statusText} للصف ( ${grade} ) الفصل ( ${className} )`;
  };

  const formatDate = (isoString) => {
    if (!isoString) return '';
    const d = new Date(isoString);
    return d.toLocaleString('ar-SA', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  };

  const currentDateTime = new Date();
  const reportDate = currentDateTime.toLocaleDateString('ar-SA');
  const reportTime = currentDateTime.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });

  const getFormattedDept = (dept) => {
    if (!dept) return 'إدارة التعليم ................';
    const cleanDept = dept.replace(/^(إدارة|ادارة)\s+(التعليم|تعليم)\s*(بمحافظة|بمنطقة|في)?\s*/i, '').trim();
    return `إدارة التعليم ${cleanDept}`;
  };

  const getFormattedSchool = (name) => {
    if (!name) return 'المدرسة: ................';
    const cleanName = name.replace(/^(مدرسة)\s*/i, '').trim();
    const excludePrefix = /^(ثانوية|الثانوية|متوسطة|المتوسطة|متوسط|ابتدائية|الابتدائية|إبتدائية|أبتدائية|ابتدائي|إبتدائي|أبتدائي)/i;
    return excludePrefix.test(cleanName) ? cleanName : `مدرسة ${cleanName}`;
  };

  return (
    <div className="animate-slide-up">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 d-print-none gap-3">
        <div>
          <h2 className="fw-bold mb-1">التقارير المتقدمة</h2>
          <p className="text-muted m-0">كشوفات الاستلام مع الكليشة الرسمية لكل فصل مستقل</p>
        </div>
        <button className="btn btn-primary-custom shadow-sm" onClick={handlePrint}>
          <Printer className="me-2" /> طباعة التقرير ({filteredData.length} طالب)
        </button>
      </div>

      <div className="glass-panel p-4 mb-4 d-print-none border-info">
        <div className="row g-3 align-items-center">
          <div className="col-auto">
            <Filter className="text-info me-2" />
            <span className="fw-bold">فلاتر التقرير:</span>
          </div>
          <div className="col-md-3">
            <select className="form-select form-control-custom" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
              <option value="الكل">جميع الحالات (مستلم وغير مستلم)</option>
              <option value="مستلم">الطلاب المستلمين فقط</option>
              <option value="غير مستلم">الطلاب غير المستلمين فقط</option>
            </select>
          </div>
          <div className="col-md-3">
            <select className="form-select form-control-custom" value={filterGrade} onChange={e => { setFilterGrade(e.target.value); setFilterClass('الكل'); }}>
              <option value="الكل">جميع الصفوف</option>
              {uniqueGrades.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div className="col-md-3">
            <select className="form-select form-control-custom" value={filterClass} onChange={e => setFilterClass(e.target.value)}>
              <option value="الكل">جميع الفصول</option>
              {uniqueClasses.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Printable Area - Visible on screen as a preview, printed natively */}
      <div className="print-container">
        {Object.keys(groupedData).length === 0 && (
          <div className="text-center mt-5 text-muted">لا توجد بيانات مطابقة لعرض التقرير</div>
        )}
        
        {Object.values(groupedData).map((group, index) => {
          const isMissingReport = filterStatus === 'غير مستلم';
          const chunkArray = (arr, size) => Array.from({ length: Math.ceil(arr.length / size) }, (v, i) => arr.slice(i * size, i * size + size));
          const chunks = isMissingReport ? chunkArray(group, 20) : [group];

          return (
          <div key={index} className="a4-report-page" dir="rtl">
            {/* Table with Header in THEAD for repeating on new pages */}
            <table className={isMissingReport ? "table table-borderless text-center align-middle w-100" : "table table-bordered border-dark text-center align-middle w-100"} style={{ fontSize: '13px', width: '100%' }}>
              <thead className={isMissingReport ? "" : "table-light"} style={{ display: 'table-header-group' }}>
                {/* Official Header & Title inside thead to repeat on page breaks */}
                <tr className="border-0">
                  <td colSpan={isMissingReport ? 1 : 7} className="border-0 bg-white p-0 text-dark w-100">
                    <div className="d-flex justify-content-between align-items-start border-bottom border-dark border-2 pb-3 mb-4 mt-2 w-100">
                      <div className="text-center" style={{ lineHeight: '1.6', fontSize: '14px', width: '33%' }}>
                        <div className="fw-bold">المملكة العربية السعودية</div>
                        <div className="fw-bold">وزارة التعليم</div>
                        <div className="fw-bold">{getFormattedDept(schoolInfo.dept)}</div>
                        <div className="fw-bold">{getFormattedSchool(schoolInfo.name)}</div>
                      </div>
                      <div className="text-center" style={{ width: '33%' }}>
                        <img 
                          src="https://upload.wikimedia.org/wikipedia/ar/1/17/Saudi_Ministry_of_Education_Logo_2025.png" 
                          alt="شعار الوزارة" 
                          style={{ height: '90px', objectFit: 'contain' }}
                        />
                      </div>
                      <div className="text-end" style={{ lineHeight: '1.6', fontSize: '14px', width: '33%' }}>
                        <div className="fw-bold">تاريخ التقرير: <span dir="ltr">{reportDate}</span></div>
                        <div className="fw-bold">وقت التقرير: <span dir="ltr">{reportTime}</span></div>
                        <div className="fw-bold">العام الدراسي: {activeYear?.name}</div>
                      </div>
                    </div>
                    
                    <div className="text-center mb-4 w-100">
                      <h5 className="fw-bold text-decoration-underline" style={{ lineHeight: '1.8' }}>
                        {getDynamicTitle(group)}
                      </h5>
                    </div>
                  </td>
                </tr>
                {/* Column Headers for Normal Report */}
                {!isMissingReport && (
                  <tr>
                    <th width="5%">م</th>
                    <th width="15%">رقم الهوية/السجل</th>
                    <th width="20%">اسم الطالب</th>
                    <th width="10%">الحالة</th>
                    <th width="15%">تاريخ/وقت الاستلام</th>
                    <th width="15%">النواقص (إن وجدت)</th>
                    <th width="20%">التوقيع الإلكتروني</th>
                  </tr>
                )}
              </thead>
              
              {isMissingReport ? (
                <tbody className="border-0">
                  <tr className="border-0">
                    <td className="border-0 p-0">
                      <div className="d-flex gap-4 justify-content-center align-items-start">
                        {chunks.map((chunk, cIdx) => (
                          <table key={cIdx} className="table table-sm table-bordered border-dark text-center mb-0" style={{ flex: 1, fontSize: '10pt' }}>
                            <thead className="table-light">
                              <tr>
                                <th width="10%">م</th>
                                <th width="35%">رقم الهوية/السجل</th>
                                <th width="55%">اسم الطالب</th>
                              </tr>
                            </thead>
                            <tbody>
                              {chunk.map((item, i) => (
                                <tr key={item.record_id}>
                                  <td style={{ fontSize: '8pt', padding: '4px' }}>{(cIdx * 20) + i + 1}</td>
                                  <td style={{ fontSize: '8pt', padding: '4px' }}>{item.record_id}</td>
                                  <td className="fw-bold px-2" style={{ textAlign: 'right', fontSize: '8pt', padding: '4px' }}>{item.name}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        ))}
                      </div>
                    </td>
                  </tr>
                </tbody>
              ) : (
                <tbody>
                  {group.map((item, i) => (
                    <tr key={item.record_id} style={{ pageBreakInside: 'avoid' }}>
                      <td>{i + 1}</td>
                      <td>{item.record_id}</td>
                      <td className="fw-bold px-2" style={{ textAlign: 'right' }}>{item.name}</td>
                      <td className={item.status === 'مستلم' ? 'text-success fw-bold' : 'text-danger fw-bold'}>
                        {item.status}
                      </td>
                      
                      <td dir="ltr" className="text-center px-2" style={{ fontSize: '11px' }}>
                        {item.status === 'مستلم' ? formatDate(item.timestamp) : ''}
                      </td>

                      <td className="px-2 text-danger fw-bold" style={{ fontSize: '11px', whiteSpace: 'pre-wrap' }}>
                        {item.missing_books || '-'}
                      </td>
                      
                      <td className="text-center px-2" style={{ fontSize: '11px' }}>
                        {item.status !== 'مستلم' ? (
                          <span className="not-received-label">لم يستلم</span>
                        ) : item.signature ? (
                          <img src={item.signature} alt="توقيع" style={{ height: '35px', objectFit: 'contain' }} />
                        ) : (
                          <span className="delivery-stamp" aria-label="تم التسليم">تم التسليم</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              )}
              <tfoot className="border-0" style={{ display: 'table-footer-group' }}>
                <tr className="border-0">
                  <td colSpan={isMissingReport ? 1 : 7} className="border-0 p-0">
                    {/* Footer Signatures */}
                    <div className="mt-4 pt-4 pb-2 d-flex justify-content-between fw-bold text-center w-100" style={{ fontSize: '14px', pageBreakInside: 'avoid' }}>
                      <div style={{ width: '30%' }}>
                        <p>أمين المستودع</p>
                        <p className="mt-4">........................</p>
                      </div>
                      <div style={{ width: '30%' }}>
                        <p>الختم الرسمي</p>
                      </div>
                      <div style={{ width: '30%' }}>
                        <p>مدير المدرسة</p>
                        <p className="mt-4">........................</p>
                      </div>
                    </div>
                  </td>
                </tr>
              </tfoot>
            </table>
            </div>
          );
        })}
      </div>

      <style>{`
        .a4-report-page {
          background: white;
          width: 100%;
          max-width: 210mm;
          min-height: 297mm;
          margin: 0 auto 20px auto;
          box-shadow: 0 5px 15px rgba(0,0,0,0.1);
          padding: 15mm;
          color: black;
          border-radius: 8px;
        }

        .delivery-stamp {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 82px;
          height: 34px;
          padding: 0 9px;
          border: 2px solid #198754;
          border-radius: 999px;
          color: #198754;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: .2px;
          transform: rotate(-5deg);
          white-space: nowrap;
        }

        .not-received-label {
          color: #dc3545;
          font-weight: 800;
          font-size: 12px;
        }

        @media print {
          @page { margin: 0; size: A4 portrait; }
          body, html { margin: 0; padding: 0; background: white !important; }
          body * { visibility: hidden; }
          .d-print-none { display: none !important; }
          
          /* Override any app layout restrictions */
          #root, .app-container, .main-content { 
            width: 100% !important; 
            max-width: 100% !important; 
            margin: 0 !important; 
            padding: 0 !important; 
            overflow: visible !important;
          }

          .print-container, .print-container * { visibility: visible; }
          .print-container { 
            position: absolute; 
            left: 0; 
            top: 0; 
            width: 100% !important;
            margin: 0;
            padding: 0;
            background: white !important;
          }
          
          .a4-report-page {
            width: 100% !important;
            max-width: none !important;
            min-height: auto;
            page-break-after: always;
            padding: 15mm !important;
            margin: 0 !important;
            box-shadow: none !important;
            border-radius: 0;
            display: block;
          }
          
          .a4-report-page:last-child {
            page-break-after: auto;
          }

          table th, table td { 
            border: 1px solid black !important; 
            padding: 4px !important; 
            color: black !important;
          }
        }
      `}</style>
    </div>
  );
}
