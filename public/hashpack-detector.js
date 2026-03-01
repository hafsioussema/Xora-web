/**
 * HashPack Detection Script
 * This injects early to detect HashPack extension
 * Run this in the document head BEFORE React loads
 */

(function initHashPackDetection() {
  let detectionAttempts = 0;
  const maxAttempts = 30; // Try for 15 seconds (30 * 500ms)

  function checkHashPack() {
    const hashpack = window.hashpack;
    
    if (hashpack) {
      console.log('✅ [HashPack Detector] Found HashPack at attempt', detectionAttempts);
      window.dispatchEvent(new Event('hashpack-detected'));
      return true;
    }

    detectionAttempts++;
    
    if (detectionAttempts % 5 === 0) {
      console.log(`🔄 [HashPack Detector] Attempt ${detectionAttempts}/${maxAttempts}...`);
    }

    if (detectionAttempts < maxAttempts) {
      setTimeout(checkHashPack, 500);
      return false;
    }

    console.warn('❌ [HashPack Detector] HashPack not detected after', detectionAttempts * 500, 'ms');
    console.log('Available injected objects:', Object.keys(window).filter(k => 
      k.toLowerCase().includes('hash') || 
      k.toLowerCase().includes('wallet') || 
      k.toLowerCase().includes('pack')
    ));
    return false;
  }

  // Start detection immediately
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkHashPack);
  } else {
    checkHashPack();
  }

  // Also check on user interaction
  document.addEventListener('click', () => {
    if (!window.hashpack) {
      console.log('🔄 [HashPack Detector] Retry on click...');
      setTimeout(checkHashPack, 100);
    }
  });
})();
