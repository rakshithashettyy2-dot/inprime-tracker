import { useState, useEffect } from 'react'
import { Plus, Pencil, ToggleLeft, ToggleRight, Download, Building2, Check } from 'lucide-react'
import * as XLSX from 'xlsx'
import { supabase } from '../../lib/supabase'
import Layout from '../../components/layout/Layout'
import Modal from '../../components/ui/Modal'
import DataTable from '../../components/ui/DataTable'
import { useToast } from '../../components/ui/Toast'

const STATES = ['Karnataka', 'Rajasthan', 'Haryana', 'Uttar Pradesh', 'Uttarakhand', 'Madhya Pradesh']

const emptyForm = {
  name: '', state: 'Karnataka', manager_name: '',
  manager_email: '', manager_phone: '', is_active: true
}

export default function ManageOffices() {
  const showToast = useToast()
  const [offices, setOffices] = useState([])
  const [loading, setLoading] = useState(true)
  const [addModal, setAddModal] = useState(false)
  const [editModal, setEditModal] = useState(false)
  const [editingOffice, setEditingOffice] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [submitting, setSubmitting] = useState(false)

  const inputClass = "w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none"

  useEffect(() => { fetchOffices() }, [])

  async function fetchOffices() {
    setLoading(true)
    const { data } = await supabase.from('area_offices').select('*').order('name')
    setOffices(data || [])
    setLoading(false)
  }

  async function handleAdd() {
    if (!form.name || !form.manager_name || !form.manager_email || !form.manager_phone) {
      showToast('Please fill all required fields', 'error'); return
    }
    if (!/^\d{10}$/.test(form.manager_phone)) {
      showToast('Phone must be 10 digits', 'error'); return
    }
    setSubmitting(true)
    try {
      const { data: officeData, error: officeError } = await supabase
        .from('area_offices')
        .insert([{
          name: form.name, state: form.state,
          manager_name: form.manager_name,
          manager_email: form.manager_email,
          manager_phone: form.manager_phone,
          is_active: true
        }])
        .select().single()
      if (officeError) throw officeError
      showToast(`Office "${form.name}" added! Please create a Supabase user for ${form.manager_email} and set their profile role to area_officer with area_office_id: ${officeData.id}`, 'info')
      setAddModal(false)
      setForm(emptyForm)
      fetchOffices()
    } catch (err) {
      showToast(err.message || 'Something went wrong', 'error')
    }
    setSubmitting(false)
  }

  function openEdit(office) {
    setEditingOffice(office)
    setForm({
      name: office.name, state: office.state,
      manager_name: office.manager_name,
      manager_email: office.manager_email,
      manager_phone: office.manager_phone,
      is_active: office.is_active
    })
    setEditModal(true)
  }

  async function handleEdit() {
    if (!form.manager_name || !form.manager_email) {
      showToast('Please fill all required fields', 'error'); return
    }
    setSubmitting(true)
    const { error } = await supabase.from('area_offices').update({
      name: form.name, state: form.state,
      manager_name: form.manager_name,
      manager_email: form.manager_email,
      manager_phone: form.manager_phone,
    }).eq('id', editingOffice.id)
    if (error) showToast(error.message, 'error')
    else { showToast('Office updated successfully', 'success'); setEditModal(false); fetchOffices() }
    setSubmitting(false)
  }

  async function toggleActive(office) {
    const msg = office.is_active
      ? `Are you sure you want to deactivate ${office.name}? The area officer will lose login access.`
      : `Activate ${office.name}?`
    if (!window.confirm(msg)) return
    const { error } = await supabase.from('area_offices')
      .update({ is_active: !office.is_active }).eq('id', office.id)
    if (error) showToast(error.message, 'error')
    else { showToast(`Office ${office.is_active ? 'deactivated' : 'activated'}`, 'info'); fetchOffices() }
  }

  function exportExcel() {
    const rows = offices.map(o => ({
      'Office Name': o.name, 'State': o.state,
      'Manager': o.manager_name, 'Email': o.manager_email,
      'Phone': o.manager_phone, 'Status': o.is_active ? 'Active' : 'Inactive',
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Offices')
    XLSX.writeFile(wb, 'InPrime_Offices.xlsx')
  }

  const columns = [
    { key: 'name', label: 'Office Name' },
    { key: 'state', label: 'State' },
    { key: 'manager_name', label: 'Manager Name' },
    { key: 'manager_email', label: 'Manager Email' },
    { key: 'manager_phone', label: 'Phone' },
    {
      key: 'is_active', label: 'Status',
      render: v => (
        <span className="px-2.5 py-1 rounded-full text-xs font-medium"
          style={{ backgroundColor: v ? '#dcfce7' : '#fee2e2', color: v ? '#16a34a' : '#dc2626' }}>
          {v ? 'Active' : 'Inactive'}
        </span>
      )
    },
    {
      key: 'id', label: 'Actions',
      render: (v, row) => (
        <div className="flex gap-2">
          <button onClick={e => { e.stopPropagation(); openEdit(row) }}
            className="p-1.5 rounded-lg text-purple-500 hover:text-purple-700 hover:bg-purple-50 transition-colors">
            <Pencil size={14} />
          </button>
          <button onClick={e => { e.stopPropagation(); toggleActive(row) }}
            className="p-1.5 rounded-lg transition-colors"
            style={{ color: row.is_active ? '#dc2626' : '#16a34a' }}>
            {row.is_active ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
          </button>
        </div>
      )
    },
  ]

  return (
    <Layout>
      <div className="space-y-6">

        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: '#F3E8FF' }}>
              <Building2 size={20} style={{ color: '#6B21A8' }} />
            </div>
            <div>
              <h2 className="font-bold text-gray-800">Area Offices</h2>
              <p className="text-xs text-gray-500">{offices.length} offices total</p>
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={exportExcel}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border-2 transition-all"
              style={{ borderColor: '#6B21A8', color: '#6B21A8' }}
              onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F3E8FF'}
              onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
              <Download size={14} /> Export List
            </button>
            <button onClick={() => { setForm(emptyForm); setAddModal(true) }}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium transition-all"
              style={{ backgroundColor: '#6B21A8' }}
              onMouseEnter={e => e.currentTarget.style.backgroundColor = '#3B0764'}
              onMouseLeave={e => e.currentTarget.style.backgroundColor = '#6B21A8'}>
              <Plus size={14} /> Add New Office
            </button>
          </div>
        </div>

        {/* Table */}
        <DataTable columns={columns} data={offices} loading={loading} searchable searchPlaceholder="Search offices..." />

        {/* Add Modal */}
        <Modal isOpen={addModal} onClose={() => setAddModal(false)} title="Add New Area Office" size="lg">
          <div className="space-y-5">
            <div className="bg-purple-50 border border-purple-200 rounded-lg px-4 py-3 text-sm text-purple-800">
              ℹ️ After adding the office, go to <strong>Supabase → Authentication → Users → Add User</strong> with the manager's email, then run the SQL to set their profile as <code>area_officer</code>.
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Office Name *</label>
                <input
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  className={inputClass}
                  placeholder="e.g. Bangalore Central"
                  onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                  onBlur={e => e.target.style.boxShadow = ''} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">State *</label>
                <select
                  value={form.state}
                  onChange={e => setForm(f => ({ ...f, state: e.target.value }))}
                  className={inputClass}
                  onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                  onBlur={e => e.target.style.boxShadow = ''}>
                  {STATES.map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Manager Name *</label>
                <input
                  value={form.manager_name}
                  onChange={e => setForm(f => ({ ...f, manager_name: e.target.value }))}
                  className={inputClass}
                  placeholder="Full name"
                  onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                  onBlur={e => e.target.style.boxShadow = ''} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Manager Email *</label>
                <input
                  type="email"
                  value={form.manager_email}
                  onChange={e => setForm(f => ({ ...f, manager_email: e.target.value }))}
                  className={inputClass}
                  placeholder="manager@inprime.com"
                  onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                  onBlur={e => e.target.style.boxShadow = ''} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Manager Phone * (10 digits)</label>
                <input
                  value={form.manager_phone}
                  onChange={e => setForm(f => ({ ...f, manager_phone: e.target.value }))}
                  className={inputClass}
                  placeholder="9876543210"
                  maxLength={10}
                  onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                  onBlur={e => e.target.style.boxShadow = ''} />
              </div>
              <div className="flex items-center gap-3 pt-6">
                <input type="checkbox" id="is_active_add" checked={form.is_active}
                  onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))}
                  className="w-4 h-4 accent-purple-700" />
                <label htmlFor="is_active_add" className="text-sm font-medium text-gray-700">Active Office</label>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button onClick={() => setAddModal(false)}
                className="px-4 py-2 rounded-lg text-sm border border-gray-200 text-gray-600 hover:bg-gray-50">
                Cancel
              </button>
              <button onClick={handleAdd} disabled={submitting}
                className="px-5 py-2 rounded-lg text-white text-sm font-medium flex items-center gap-2"
                style={{ backgroundColor: submitting ? '#7C3AED' : '#6B21A8' }}
                onMouseEnter={e => { if (!submitting) e.currentTarget.style.backgroundColor = '#3B0764' }}
                onMouseLeave={e => { if (!submitting) e.currentTarget.style.backgroundColor = '#6B21A8' }}>
                {submitting
                  ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <Check size={15} />}
                {submitting ? 'Adding...' : 'Add Office'}
              </button>
            </div>
          </div>
        </Modal>

        {/* Edit Modal */}
        <Modal isOpen={editModal} onClose={() => setEditModal(false)}
          title={`Edit — ${editingOffice?.name}`} size="lg">
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Office Name *</label>
                <input
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  className={inputClass}
                  placeholder="e.g. Bangalore Central"
                  onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                  onBlur={e => e.target.style.boxShadow = ''} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">State *</label>
                <select
                  value={form.state}
                  onChange={e => setForm(f => ({ ...f, state: e.target.value }))}
                  className={inputClass}
                  onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                  onBlur={e => e.target.style.boxShadow = ''}>
                  {STATES.map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Manager Name *</label>
                <input
                  value={form.manager_name}
                  onChange={e => setForm(f => ({ ...f, manager_name: e.target.value }))}
                  className={inputClass}
                  placeholder="Full name"
                  onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                  onBlur={e => e.target.style.boxShadow = ''} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Manager Email *</label>
                <input
                  type="email"
                  value={form.manager_email}
                  onChange={e => setForm(f => ({ ...f, manager_email: e.target.value }))}
                  className={inputClass}
                  placeholder="manager@inprime.com"
                  onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                  onBlur={e => e.target.style.boxShadow = ''} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Manager Phone * (10 digits)</label>
                <input
                  value={form.manager_phone}
                  onChange={e => setForm(f => ({ ...f, manager_phone: e.target.value }))}
                  className={inputClass}
                  placeholder="9876543210"
                  maxLength={10}
                  onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                  onBlur={e => e.target.style.boxShadow = ''} />
              </div>
              <div className="flex items-center gap-3 pt-6">
                <input type="checkbox" id="is_active_edit" checked={form.is_active}
                  onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))}
                  className="w-4 h-4 accent-purple-700" />
                <label htmlFor="is_active_edit" className="text-sm font-medium text-gray-700">Active Office</label>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button onClick={() => setEditModal(false)}
                className="px-4 py-2 rounded-lg text-sm border border-gray-200 text-gray-600 hover:bg-gray-50">
                Cancel
              </button>
              <button onClick={handleEdit} disabled={submitting}
                className="px-5 py-2 rounded-lg text-white text-sm font-medium flex items-center gap-2"
                style={{ backgroundColor: submitting ? '#7C3AED' : '#6B21A8' }}
                onMouseEnter={e => { if (!submitting) e.currentTarget.style.backgroundColor = '#3B0764' }}
                onMouseLeave={e => { if (!submitting) e.currentTarget.style.backgroundColor = '#6B21A8' }}>
                {submitting
                  ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <Check size={15} />}
                {submitting ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </Modal>

      </div>
    </Layout>
  )
}