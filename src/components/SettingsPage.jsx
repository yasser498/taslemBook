import React, { useState, useEffect } from 'react';
import { db, dbService } from '../services/db';
import { Database, Calendar, Download, Upload, ShieldCheck, Save, MessageSquareCheck } from 'lucide-react';

export default function SettingsPage() {
  const [years, setYears] = useState([]);
  const [activeYear, setActiveYear] = useState(null);
  const [schoolName, setSchoolName] = useState('');
  const [eduDept, setEduDept] = useState('');
  const [showDeliveryConfirmation, setShowDeliveryConfirmation] = useState(true);

  useEffect(() => {
    loadYears();
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setSchoolName(await dbService.getSetting('schoolName'));
    setEduDept(await dbService.getSetting('eduDept'));
    const savedConfirmationSetting = await dbService.getSetting('showDeliveryConfirmation');
    setShowDeliveryConfirmation(savedConfirmationSetting === '' ? true : savedConfirmationSetting === true || savedConfirmationSetting === 'true');
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    await dbService.setSetting('schoolName', schoolName);
    await dbService.setSetting('eduDept', eduDept);
    await dbService.setSetting('showDeliveryConfirmation', showDeliveryConfirmation);
    alert('تم حفظ إعدادات المدرسة بنجاح!');
  };

  const loadYears = async () => {
    const all = await dbService.getAllYears();
    setYears(all);
    const active = all.find(y => y.is_active);
    setActiveYear(active || null);
  };

  const addYear = async (e) => {
    e.preventDefault();
    const name = e.target.yearName.value.trim();
    if (!name) return;
    try {
      await db.academicYears.add({ name, is_active: years.length === 0 ? 1 : 0 });
      e.target.reset();
      loadYears();
    } catch(err) {
      alert('ربما يكون هذا العام مسجل مسبقاً!');
    }
  };

  const setYearActive = async (id) => {
    await dbService.setActiveYear(id);
    loadYears();
  };

  const handleExport = async () => {
    const jsonStr = await dbService.exportDatabase();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TaslimBook_Backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!window.confirm('تحذير: هذه العملية ستحذف جميع البيانات الحالية وتستبدلها بالنسخة الاحتياطية! هل أنت متأكد؟')) return;
    
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        await dbService.importDatabase(event.target.result);
        alert('تمت استعادة النسخة الاحتياطية بنجاح!');
        loadYears();
      } catch (err) {
        alert('خطأ في استعادة النسخة: الملف غير صالح.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="animate-slide-up">
      <div className="mb-4">
        <h2 className="fw-bold mb-1">الإعدادات وقاعدة البيانات</h2>
        <p className="text-muted m-0">التحكم بالأعوام الدراسية والنسخ الاحتياطي</p>
      </div>

      <div className="row g-4">
        {/* Academic Years */}
        <div className="col-12 col-md-6">
          <div className="glass-panel p-4 h-100">
            <h5 className="fw-bold mb-4 text-primary d-flex align-items-center"><Calendar className="me-2" /> الأعوام الدراسية</h5>
            
            <form onSubmit={addYear} className="mb-4 d-flex gap-2">
              <input name="yearName" className="form-control form-control-custom" placeholder="مثال: 1446 هـ" required />
              <button type="submit" className="btn btn-primary-custom px-4">إضافة</button>
            </form>

            <ul className="list-group">
              {years.map(y => (
                <li key={y.id} className="list-group-item bg-transparent text-dark border-secondary d-flex justify-content-between align-items-center py-3">
                  <div>
                    <span className="fw-bold">{y.name}</span>
                    {y.is_active ? <span className="badge bg-success ms-2">نشط حالياً</span> : null}
                  </div>
                  {!y.is_active && (
                    <button className="btn btn-sm btn-outline-success rounded-pill" onClick={() => setYearActive(y.id)}>
                      <ShieldCheck size={16} className="me-1" /> تفعيل
                    </button>
                  )}
                </li>
              ))}
              {years.length === 0 && <li className="list-group-item bg-transparent text-muted border-0 text-center">لا توجد أعوام مسجلة</li>}
            </ul>
          </div>
        </div>

        {/* Database Management */}
        <div className="col-12 col-md-6">
          <div className="glass-panel p-4 h-100 border-warning">
            <h5 className="fw-bold mb-4 text-warning d-flex align-items-center"><Database className="me-2" /> إدارة قاعدة البيانات محلياً</h5>
            
            <div className="alert alert-warning bg-warning bg-opacity-10 text-warning border-0">
              جميع بياناتك محفوظة <strong>محلياً في هذا المتصفح</strong>. إذا قمت بمسح بيانات التصفح، ستفقد طلابك. يُنصح بأخذ نسخة احتياطية بشكل دوري.
            </div>

            <div className="d-grid gap-3 mt-4">
              <button className="btn btn-primary-custom d-flex align-items-center justify-content-center" onClick={handleExport}>
                <Download className="me-2" /> تصدير نسخة احتياطية (.json)
              </button>
              
              <div className="position-relative">
                <input 
                  type="file" 
                  accept=".json" 
                  className="position-absolute top-0 start-0 w-100 h-100 opacity-0 cursor-pointer" 
                  style={{ cursor: 'pointer' }}
                  onChange={handleImport}
                />
                <button className="btn btn-outline-warning w-100 d-flex align-items-center justify-content-center">
                  <Upload className="me-2" /> استعادة نسخة احتياطية
                </button>
              </div>
            </div>
          </div>
        </div>
        {/* School Settings */}
        <div className="col-12 mt-4">
          <div className="glass-panel p-4 border-info">
            <h5 className="fw-bold mb-4 text-info d-flex align-items-center"><Save className="me-2" /> بيانات التقرير الرسمية</h5>
            <form onSubmit={saveSettings} className="row g-3">
              <div className="col-md-5">
                <label className="form-label text-muted">إدارة التعليم</label>
                <input 
                  type="text" 
                  className="form-control form-control-custom" 
                  placeholder="مثال: إدارة تعليم جدة" 
                  value={eduDept}
                  onChange={e => setEduDept(e.target.value)}
                />
              </div>
              <div className="col-md-5">
                <label className="form-label text-muted">اسم المدرسة</label>
                <input 
                  type="text" 
                  className="form-control form-control-custom" 
                  placeholder="مثال: مدرسة الفلاح الثانوية" 
                  value={schoolName}
                  onChange={e => setSchoolName(e.target.value)}
                />
              </div>
              <div className="col-md-2 d-flex align-items-end">
                <button type="submit" className="btn btn-primary-custom w-100">حفظ البيانات</button>
              </div>
            </form>
          </div>
        </div>

        {/* Delivery Settings */}
        <div className="col-12 mt-4">
          <div className="glass-panel p-4 border-success">
            <h5 className="fw-bold mb-4 text-success d-flex align-items-center"><MessageSquareCheck className="me-2" /> إعدادات التسليم</h5>
            <form onSubmit={saveSettings}>
              <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                <div>
                  <label className="form-label fw-bold text-dark mb-1" htmlFor="showDeliveryConfirmation">
                    إظهار رسالة تأكيد التسليم للطالب
                  </label>
                  <div className="text-muted small">عند تعطيل هذا الخيار سيتم اعتماد التسليم مباشرة بعد مسح الطالب.</div>
                </div>
                <div className="form-check form-switch mb-0">
                  <input
                    id="showDeliveryConfirmation"
                    className="form-check-input"
                    type="checkbox"
                    role="switch"
                    checked={showDeliveryConfirmation}
                    onChange={(e) => setShowDeliveryConfirmation(e.target.checked)}
                    style={{ width: '3rem', height: '1.5rem', cursor: 'pointer' }}
                  />
                  <label className="form-check-label ms-2" htmlFor="showDeliveryConfirmation">
                    {showDeliveryConfirmation ? 'مفعّلة' : 'معطّلة'}
                  </label>
                </div>
              </div>
              <button type="submit" className="btn btn-success mt-4">حفظ إعدادات التسليم</button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
