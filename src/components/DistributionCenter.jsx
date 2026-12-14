import React, { useState, useEffect, useRef } from 'react';
import { db, dbService } from '../services/db';
import { Scan, UserCheck, UserX, AlertCircle, Camera, Edit3, XCircle } from 'lucide-react';
import { Html5QrcodeScanner } from 'html5-qrcode';

// --- Signature Canvas Component ---
const SignatureCanvas = ({ onSign }) => {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if(!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#000';
  }, []);

  const getCoordinates = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const startDrawing = (e) => {
    if (e.cancelable && e.type.includes('touch')) e.preventDefault();
    const { x, y } = getCoordinates(e);
    const ctx = canvasRef.current.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    if (e.cancelable && e.type.includes('touch')) e.preventDefault();
    const { x, y } = getCoordinates(e);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (isDrawing) {
      setIsDrawing(false);
      onSign(canvasRef.current.toDataURL('image/png'));
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    onSign(null);
  };

  return (
    <div className="d-flex flex-column align-items-center">
      <div style={{ touchAction: 'none', border: '2px dashed #cbd5e1', borderRadius: '12px', overflow: 'hidden', background: '#f8fafc' }}>
        <canvas 
          ref={canvasRef} 
          width={300} 
          height={150} 
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseOut={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          style={{ cursor: 'crosshair' }}
        />
      </div>
      <button className="btn btn-sm btn-outline-secondary mt-2 rounded-pill px-3" onClick={clearCanvas}>
        <XCircle size={14} className="me-1" /> مسح التوقيع
      </button>
    </div>
  );
};

export default function DistributionCenter() {
  const [barcode, setBarcode] = useState('');
  const [lastAction, setLastAction] = useState(null);
  const [recentScans, setRecentScans] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [activeYear, setActiveYear] = useState(null);
  const [excludedStudentPrompt, setExcludedStudentPrompt] = useState(null);
  const [deliveryPrompt, setDeliveryPrompt] = useState(null);
  const [showDeliveryConfirmation, setShowDeliveryConfirmation] = useState(true);
  
  const inputRef = useRef(null);
  const submitTimeout = useRef(null);
  const isProcessing = useRef(false);
  const lastScan = useRef({ code: '', time: 0 });
  const [isCameraOpen, setIsCameraOpen] = useState(false);

  useEffect(() => {
    const init = async () => {
      const year = await dbService.getActiveYear();
      setActiveYear(year);
      const savedConfirmationSetting = await dbService.getSetting('showDeliveryConfirmation');
      setShowDeliveryConfirmation(savedConfirmationSetting === '' ? true : savedConfirmationSetting === true || savedConfirmationSetting === 'true');
    };
    init();

    // Poll latest 10 distributions
    const fetchLatest = async () => {
      try {
        const dists = await db.distributions.orderBy('timestamp').reverse().limit(10).toArray();
        const enriched = await Promise.all(dists.map(async d => {
          const student = await db.students.get(d.student_id);
          return { ...d, name: student?.name, grade: student?.grade, class_name: student?.class_name };
        }));
        setRecentScans(enriched);
      } catch(err) {
        console.error(err);
      }
    };
    
    fetchLatest();
    const interval = setInterval(fetchLatest, 2000);
    return () => clearInterval(interval);
  }, []);

  const playSound = (type) => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      if (type === 'success') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.1);
      } else {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(300, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 0.2);
      }
      
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.05);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.3);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.3);
    } catch(e) {}
  };

  useEffect(() => {
    if (isCameraOpen) {
      const scanner = new Html5QrcodeScanner('reader', {
        qrbox: { width: 250, height: 250 },
        fps: 15,
        videoConstraints: { facingMode: "environment" }
      });
      scanner.render((decodedText) => {
        const now = Date.now();
        if (lastScan.current.code === decodedText && (now - lastScan.current.time) < 4000) return;
        lastScan.current = { code: decodedText, time: now };

        playSound('success');
        triggerSubmit(decodedText);
      }, () => {});
      return () => { try { scanner.clear(); } catch(e) {} };
    }
  }, [isCameraOpen]);

  useEffect(() => {
    const focusInput = () => inputRef.current?.focus();
    focusInput();
    window.addEventListener('click', focusInput);
    return () => window.removeEventListener('click', focusInput);
  }, []);

  const handleInputChange = (e) => {
    // Debounce both names and barcodes so the user can finish typing before
    // the search starts, without requiring Enter or the submit button.
    const val = e.target.value;
    setBarcode(val);
    if (submitTimeout.current) clearTimeout(submitTimeout.current);
    if (val.trim().length >= 4) {
      submitTimeout.current = setTimeout(() => triggerSubmit(val), 900);
    }
  };

  const handleBarcodeSubmit = (e) => {
    if (e) e.preventDefault();
    if (submitTimeout.current) clearTimeout(submitTimeout.current);
    triggerSubmit(barcode);
  };

  const triggerSubmit = async (codeValue) => {
    if (isProcessing.current || !activeYear) return;
    const code = codeValue.trim();
    if (!code) return;
    
    isProcessing.current = true;
    setBarcode(''); 

    try {
      // Find exact record_id OR search in name
      let students = [];
      const exactMatch = await db.students.get(code);
      if (exactMatch) {
        students = [exactMatch];
      } else {
        // Name search (case insensitive simulation)
        students = await db.students.filter(s => s.name.includes(code)).toArray();
      }
      
      if (students.length === 0) {
        playSound('error');
        showNotification('error', 'الطالب غير موجود', `تأكد من الرقم أو الاسم: ${code}`, <UserX size={40} />);
        return;
      }

      if (students.length > 1) {
        setSearchResults(students);
        isProcessing.current = false;
        return;
      }

      await processStudent(students[0]);
    } catch (err) {
      console.error(err);
      isProcessing.current = false;
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const showNotification = (type, title, message, icon, duration = 3000) => {
    const newAction = { id: Date.now(), type, title, message, icon };
    setLastAction(newAction);
    setTimeout(() => {
      setLastAction(prev => (prev?.id === newAction.id ? null : prev));
    }, duration);
    isProcessing.current = false;
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const processStudent = async (student, overrideExclude = false) => {
    try {
      setSearchResults([]); 
      
      if (student.is_excluded && !overrideExclude) {
        playSound('error');
        setExcludedStudentPrompt(student);
        isProcessing.current = false;
        return;
      }
      
      const dists = await db.distributions.where({ student_id: student.record_id }).toArray();
      if (dists.length > 0) {
        playSound('error');
        const distTime = new Date(dists[0].timestamp).toLocaleString('ar-SA');
        showNotification('warning', 'تم التسليم مسبقاً', `${student.name} | ${distTime}`, <AlertCircle size={40} />);
        return;
      }

      // Check Inventory Link
      const allInv = await db.booksInventory.where('academic_year_id').equals(student.academic_year_id).toArray();
      const inventory = allInv.find(inv => inv.grade === student.grade);
      const totalStock = inventory ? (inventory.cartons * inventory.copies_per_carton) + inventory.extra_copies : 0;

      if (totalStock === 0) {
        playSound('error');
        showNotification('error', 'لم يتم إدخال مخزون!', `الرجاء إضافة مخزون للصف (${student.grade}) أولاً لتتمكن من التسليم.`, <AlertCircle size={40} />);
        return;
      }

      // Check if stock is exhausted
      const allDists = await db.distributions.where('academic_year_id').equals(student.academic_year_id).toArray();
      const allStudents = await db.students.where('academic_year_id').equals(student.academic_year_id).toArray();
      const gradeStudentIds = new Set(allStudents.filter(s => s.grade === student.grade).map(s => s.record_id));
      const distributedCount = allDists.filter(d => gradeStudentIds.has(d.student_id)).length;

      if (distributedCount >= totalStock) {
        playSound('error');
        showNotification('error', 'نفد المخزون!', `لا توجد كتب متبقية في المخزون للصف (${student.grade}). تم تسليم ${distributedCount} من أصل ${totalStock}.`, <AlertCircle size={40} />);
        return;
      }

      // Respect the setting: either show the confirmation/signature form or approve directly.
      if (showDeliveryConfirmation) {
        setDeliveryPrompt(student);
        isProcessing.current = false;
      } else {
        await confirmDelivery(null, '', student);
      }
    } catch (err) {
      console.error(err);
      isProcessing.current = false;
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const confirmDelivery = async (signatureData, missingBooksText, studentOverride = null) => {
    const student = studentOverride || deliveryPrompt;
    if (!student) {
      isProcessing.current = false;
      return;
    }
    setDeliveryPrompt(null);
    isProcessing.current = true;
    try {
      await db.distributions.add({
        student_id: student.record_id,
        academic_year_id: student.academic_year_id,
        timestamp: new Date().toISOString(),
        status: 'استلام',
        signature: signatureData || null,
        missing_books: missingBooksText || ''
      });
      
      await db.auditLog.add({
        user: 'النظام',
        action: 'تسليم كتب',
        student_id: student.record_id,
        timestamp: new Date().toISOString()
      });

      playSound('success');
      showNotification('success', 'تم التسليم بنجاح', `${student.name} - ${student.grade}`, <UserCheck size={40} />, 2000);
    } catch (err) {
      console.error(err);
      isProcessing.current = false;
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  if (!activeYear) return <div className="alert alert-warning text-center glass-panel">يرجى تفعيل العام الدراسي</div>;

  return (
    <div className="animate-slide-up d-flex flex-column align-items-center position-relative h-100">
      {isCameraOpen && (
        <div className="mb-4 w-100 animate__animated animate__zoomIn" style={{ maxWidth: '500px' }}>
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h5 className="mb-0 text-primary fw-bold"><Camera className="me-2" /> الكاميرا</h5>
            <button className="btn btn-sm btn-outline-danger rounded-pill" onClick={() => setIsCameraOpen(false)}>إغلاق</button>
          </div>
          <div id="reader" className="bg-dark rounded-4 shadow-lg overflow-hidden border border-2 border-primary"></div>
        </div>
      )}

      <form onSubmit={handleBarcodeSubmit} className="mb-4 w-100" style={{ maxWidth: '500px' }}>
        <div className="input-group input-group-lg shadow-lg" style={{ borderRadius: '16px', overflow: 'hidden' }}>
          <span className="input-group-text bg-white border-0 text-primary">
            <Scan size={24} />
          </span>
          <input 
            ref={inputRef}
            type="text" 
            className="form-control border-0 text-center fw-bold"
            placeholder="امسح الباركود، أو ابحث..."
            value={barcode} 
            onChange={handleInputChange} 
            style={{ fontSize: '1.2rem', padding: '15px' }}
          />
          <button type="submit" className="btn btn-primary-custom px-4 rounded-0">تسجيل</button>
          {!isCameraOpen && (
            <button type="button" className="btn btn-dark px-3" onClick={() => setIsCameraOpen(true)}>
              <Camera size={24} />
            </button>
          )}
        </div>
      </form>

      {searchResults.length > 0 && (
        <div className="glass-panel p-4 mb-4 w-100 animate-slide-up" style={{ maxWidth: '600px' }}>
          <h5 className="mb-3 text-primary fw-bold">اختر الطالب:</h5>
          <div className="list-group gap-2">
            {searchResults.map(student => (
              <button 
                key={student.record_id}
                type="button"
                className="list-group-item list-group-item-action d-flex justify-content-between align-items-center text-end border-0 rounded-3 shadow-sm"
                onClick={() => {
                  isProcessing.current = true;
                  processStudent(student);
                }}
              >
                <div>
                  <span className="fw-bold d-block text-dark">{student.name}</span>
                  <small className="text-muted">{student.grade} - {student.class_name}</small>
                </div>
                <span className="badge bg-primary rounded-pill">{student.record_id}</span>
              </button>
            ))}
          </div>
          <button className="btn btn-outline-danger rounded-pill mt-3 w-100" onClick={() => setSearchResults([])}>إلغاء البحث</button>
        </div>
      )}

      {!searchResults.length && !lastAction && (
        <div className="text-center mt-5 opacity-50">
          <Scan size={80} className="mb-4" />
          <h3 className="fw-bold">جاهز للمسح</h3>
        </div>
      )}

      {lastAction && (
        <div 
          className="glass-panel p-4 text-center position-fixed top-0 start-50 translate-middle-x mt-4 shadow-lg animate-slide-up" 
          style={{ width: '90%', maxWidth: '400px', zIndex: 1050, borderTop: `6px solid ${lastAction.type === 'success' ? 'var(--accent-color)' : lastAction.type === 'error' ? 'var(--danger-color)' : 'var(--warning-color)'}`, backgroundColor: '#ffffff' }}
        >
          <div style={{ color: lastAction.type === 'success' ? 'var(--accent-color)' : lastAction.type === 'error' ? 'var(--danger-color)' : 'var(--warning-color)' }}>
            {lastAction.icon}
          </div>
          <h4 className="fw-bold mt-3 text-dark">{lastAction.title}</h4>
          <h6 className="m-0 text-muted">{lastAction.message}</h6>
        </div>
      )}

      {recentScans.length > 0 && !searchResults.length && (
        <div className="glass-panel p-4 mt-auto w-100" style={{ maxWidth: '700px' }}>
          <h6 className="mb-3 text-muted fw-bold">آخر العمليات المباشرة</h6>
          <div className="table-responsive">
            <table className="table table-borderless align-middle text-center mb-0 text-dark">
              <tbody>
                {recentScans.map((scan) => (
                  <tr key={scan.id} style={{ borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
                    <td className="fw-bold text-end">{scan.name}</td>
                    <td>{scan.grade}</td>
                    <td className="text-muted text-start" dir="ltr">{new Date(scan.timestamp).toLocaleTimeString('ar-SA')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Excluded Student Modal */}
      {excludedStudentPrompt && (
        <div className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center bg-dark bg-opacity-75" style={{ zIndex: 1060, backdropFilter: 'blur(5px)' }}>
          <div className="glass-panel p-4 text-center animate__animated animate__zoomIn" style={{ maxWidth: '450px', width: '90%' }}>
            <AlertCircle size={70} className="text-warning mb-3" />
            <h3 className="fw-bold text-dark mb-3">طالب مستبعد!</h3>
            <div className="alert alert-warning bg-warning bg-opacity-10 border-warning border-start border-4 text-dark mb-4">
              الطالب <strong className="text-danger fs-5">{excludedStudentPrompt.name}</strong> مسجل في النظام كمستبعد من استلام الكتب.
              <br/>
              هل تريد تسليمه الكتب على أي حال؟
            </div>
            <div className="d-flex flex-column flex-sm-row gap-3 justify-content-center mt-4">
              <button 
                className="btn btn-success px-4 py-2 rounded-pill fw-bold shadow-sm" 
                onClick={() => {
                   const s = excludedStudentPrompt;
                   setExcludedStudentPrompt(null);
                   isProcessing.current = true;
                   processStudent(s, true);
                }}
              >
                <UserCheck className="me-2" size={20} /> نعم، تسليم الطالب
              </button>
              <button 
                className="btn btn-danger px-4 py-2 rounded-pill fw-bold shadow-sm" 
                onClick={() => {
                   setExcludedStudentPrompt(null);
                   setTimeout(() => inputRef.current?.focus(), 50);
                }}
              >
                <UserX className="me-2" size={20} /> لا أريد تسليمه
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delivery Confirmation & Signature Modal */}
      {deliveryPrompt && (
        <div className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center bg-dark bg-opacity-75" style={{ zIndex: 1060, backdropFilter: 'blur(5px)' }}>
          <div className="glass-panel p-4 animate__animated animate__zoomIn" style={{ maxWidth: '500px', width: '90%' }}>
            <h4 className="fw-bold text-primary mb-3 text-center border-bottom pb-2">
              تأكيد التسليم للطالب
            </h4>
            <div className="text-center mb-3">
              <span className="fw-bold text-dark fs-5 d-block">{deliveryPrompt.name}</span>
              <span className="text-muted">{deliveryPrompt.grade} - {deliveryPrompt.class_name}</span>
            </div>

            <DeliveryForm student={deliveryPrompt} onConfirm={confirmDelivery} onCancel={() => { setDeliveryPrompt(null); setTimeout(() => inputRef.current?.focus(), 50); }} />
          </div>
        </div>
      )}

    </div>
  );
}

// Subcomponent to handle the state inside the modal cleanly
const DeliveryForm = ({ student, onConfirm, onCancel }) => {
  const [hasMissing, setHasMissing] = useState(false);
  const [missingText, setMissingText] = useState('');
  const [signature, setSignature] = useState(null);

  return (
    <div>
      {/* Missing Books Section */}
      <div className="mb-4 bg-light p-3 rounded-3 border border-warning">
        <div className="form-check form-switch mb-2 d-flex align-items-center gap-2">
          <input 
            className="form-check-input mt-0" 
            type="checkbox" 
            id="missingBooksSwitch" 
            checked={hasMissing}
            onChange={(e) => setHasMissing(e.target.checked)}
            style={{ width: '2.5rem', height: '1.25rem', cursor: 'pointer' }}
          />
          <label className="form-check-label fw-bold text-dark cursor-pointer mb-0" htmlFor="missingBooksSwitch" style={{ cursor: 'pointer' }}>
            يوجد نقص في الكتب للطالب؟
          </label>
        </div>
        
        {hasMissing && (
          <div className="mt-2 animate__animated animate__fadeIn">
            <input 
              type="text" 
              className="form-control border-warning" 
              placeholder="اكتب أسماء الكتب الناقصة (مثال: علوم، لغتي)..."
              value={missingText}
              onChange={(e) => setMissingText(e.target.value)}
              autoFocus
            />
          </div>
        )}
      </div>

      {/* Signature Section */}
      <div className="mb-4">
        <h6 className="fw-bold text-dark mb-2 text-center"><Edit3 size={16} className="me-1"/> التوقيع الإلكتروني للطالب (اختياري)</h6>
        <SignatureCanvas onSign={setSignature} />
      </div>

      <div className="d-flex gap-2">
        <button 
          className="btn btn-success flex-grow-1 fw-bold rounded-pill shadow-sm"
          onClick={() => onConfirm(signature, hasMissing ? missingText : '')}
        >
          <UserCheck size={18} className="me-1" /> اعتماد التسليم
        </button>
        <button 
          className="btn btn-light border-secondary text-dark rounded-pill shadow-sm px-4"
          onClick={onCancel}
        >
          إلغاء
        </button>
      </div>
    </div>
  );
};
