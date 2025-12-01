import React, { useState } from 'react';
import { Settings, Check, Lock } from 'lucide-react';

interface Props {
  currentKey: string;
  onSave: (key: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<Props> = ({ currentKey, onSave, isOpen, onClose }) => {
  const [key, setKey] = useState(currentKey);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-surface border border-white/10 w-full max-w-md p-6 rounded-2xl shadow-2xl animate-in zoom-in-95 duration-200">
        <div className="flex items-center gap-3 mb-6 text-primary">
          <Settings size={24} />
          <h2 className="text-xl font-bold text-white">Application Settings</h2>
        </div>
        
        <div className="mb-6">
          <label className="block text-sm font-medium text-slate-400 mb-2">TMDB API Key (Required)</label>
          <div className="relative">
             <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16}/>
             <input 
               type="text" 
               value={key}
               onChange={(e) => setKey(e.target.value)}
               className="w-full bg-black/50 border border-slate-700 rounded-xl py-3 pl-10 pr-4 text-white text-sm focus:ring-2 focus:ring-primary outline-none transition-all"
               placeholder="Enter your TMDB Read Access Token or Key"
             />
          </div>
          <p className="text-xs text-slate-500 mt-2">
            The key is stored locally in your browser.
          </p>
        </div>

        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
            Cancel
          </button>
          <button 
            onClick={() => { onSave(key); onClose(); }} 
            className="bg-primary hover:bg-primary/90 text-white px-6 py-2 rounded-lg font-medium flex items-center gap-2 transition-all active:scale-95"
          >
            <Check size={16}/> Save Changes
          </button>
        </div>
      </div>
    </div>
  );
};
