import { useState, useEffect } from 'react'
import { Plus, Pencil, Trash2, Package, Check } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import Layout from '../../components/layout/Layout'
import { useToast } from '../../components/ui/Toast'

export default function ManageItems() {
  const showToast = useToast()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [itemName, setItemName] = useState('')
  const [itemCost, setItemCost] = useState('')

  const inputClass = "w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none"

  useEffect(() => { fetchItems() }, [])

  async function fetchItems() {
    setLoading(true)
    const { data } = await supabase.from('collateral_items').select('*').order('name')
    setItems(data || [])
    setLoading(false)
  }

  function openNew() {
    setEditingItem(null)
    setItemName('')
    setItemCost('')
    setModal(true)
  }

  function openEdit(item) {
    setEditingItem(item)
    setItemName(item.name)
    setItemCost(String(item.unit_cost))
    setModal(true)
  }

  async function save() {
    if (!itemName.trim()) { showToast('Item name is required', 'error'); return }
    const payload = { name: itemName.trim(), unit_cost: Number(itemCost) || 0 }
    const { error } = editingItem
      ? await supabase.from('collateral_items').update(payload).eq('id', editingItem.id)
      : await supabase.from('collateral_items').insert([payload])
    if (error) showToast(error.message, 'error')
    else { showToast(editingItem ? 'Item updated' : 'Item added', 'success'); setModal(false); fetchItems() }
  }

  async function deleteItem(id) {
    if (!window.confirm('Delete this item?')) return
    const { error } = await supabase.from('collateral_items').delete().eq('id', id)
    if (error) showToast(error.message, 'error')
    else { showToast('Item deleted', 'info'); fetchItems() }
  }

  return (
    <Layout>
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 flex items-center justify-between" style={{ backgroundColor: '#3B0764' }}>
          <h2 className="text-white font-semibold text-lg flex items-center gap-2">
            <Package size={18} /> Collateral Items
          </h2>
          <button onClick={openNew}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-white"
            style={{ color: '#6B21A8' }}>
            <Plus size={15} /> Add Item
          </button>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead style={{ backgroundColor: '#F3E8FF' }}>
              <tr>
                {['#', 'Item Name', 'Unit Cost (₹)', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-purple-900">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-gray-400">
                    No items yet — add your first one!
                  </td>
                </tr>
              ) : items.map((item, i) => (
                <tr key={item.id} className={i % 2 === 0 ? 'bg-white' : 'bg-purple-50'}>
                  <td className="px-4 py-3 text-gray-400">{i + 1}</td>
                  <td className="px-4 py-3 font-medium text-gray-800">{item.name}</td>
                  <td className="px-4 py-3 text-gray-600">₹{item.unit_cost}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button onClick={() => openEdit(item)}
                        className="p-1.5 rounded-lg text-purple-500 hover:bg-purple-50">
                        <Pencil size={14} />
                      </button>
                      <button onClick={() => deleteItem(item.id)}
                        className="p-1.5 rounded-lg text-red-400 hover:bg-red-50">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
          onClick={() => setModal(false)}>
          <div className="w-full max-w-sm bg-white rounded-xl shadow-2xl overflow-hidden"
            style={{ animation: 'slideDown 0.2s ease-out' }}
            onClick={e => e.stopPropagation()}>
            <style>{`@keyframes slideDown { from { transform: translateY(-20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }`}</style>
            <div className="flex items-center justify-between px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
              <h2 className="text-white font-semibold">{editingItem ? 'Edit Item' : 'Add New Item'}</h2>
              <button onClick={() => setModal(false)} className="text-purple-300 hover:text-white">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Item Name *</label>
                <input
                  value={itemName}
                  onChange={e => setItemName(e.target.value)}
                  className={inputClass}
                  placeholder="e.g. Pen, Banner, T-Shirt"
                  onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                  onBlur={e => e.target.style.boxShadow = ''}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Unit Cost (₹)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={itemCost}
                  onChange={e => {
                    const val = e.target.value
                    if (val === '' || /^\d*\.?\d*$/.test(val)) setItemCost(val)
                  }}
                  className={inputClass}
                  placeholder="Enter cost e.g. 25"
                  onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                  onBlur={e => e.target.style.boxShadow = ''}
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button onClick={() => setModal(false)}
                  className="px-4 py-2 rounded-lg text-sm border border-gray-200 text-gray-600 hover:bg-gray-50">
                  Cancel
                </button>
                <button onClick={save}
                  className="px-5 py-2 rounded-lg text-white text-sm font-medium flex items-center gap-2"
                  style={{ backgroundColor: '#6B21A8' }}
                  onMouseEnter={e => e.currentTarget.style.backgroundColor = '#3B0764'}
                  onMouseLeave={e => e.currentTarget.style.backgroundColor = '#6B21A8'}>
                  <Check size={15} /> {editingItem ? 'Update' : 'Add Item'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  )
}