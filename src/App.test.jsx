import { render, screen, fireEvent } from '@testing-library/react'
import '@testing-library/jest-dom'
import App from './App'

describe('Machines Manager admin flow', () => {
  it('lets an admin create a user with credentials and lets that user log in to record machine activity', () => {
    render(<App />)

    fireEvent.change(screen.getByLabelText(/username/i), {
      target: { value: 'admin' },
    })
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'admin123' },
    })
    fireEvent.click(screen.getByRole('button', { name: /login/i }))

    expect(screen.getByText(/admin dashboard/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/export start date/i)).toHaveAttribute('placeholder', 'DD/MM/YYYY')
    expect(screen.getByLabelText(/export end date/i)).toHaveAttribute('placeholder', 'DD/MM/YYYY')

    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: 'Alice Johnson' },
    })
    fireEvent.change(screen.getByLabelText(/username/i, { selector: 'input' }).length ? screen.getAllByLabelText(/username/i)[1] : screen.getByLabelText(/username/i), {
      target: { value: 'alice' },
    })
    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'alice@example.com' },
    })
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'alice123' },
    })
    fireEvent.change(screen.getByLabelText(/role/i), {
      target: { value: 'Operator' },
    })
    fireEvent.click(screen.getByRole('button', { name: /add user/i }))

    expect(screen.getByText('Alice Johnson')).toBeInTheDocument()
    expect(screen.getByText('alice@example.com')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /logout/i }))

    fireEvent.change(screen.getByLabelText(/username/i), {
      target: { value: 'alice' },
    })
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'alice123' },
    })
    fireEvent.click(screen.getByRole('button', { name: /login/i }))

    expect(screen.getByText(/user dashboard/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /laser cutter a/i }))

    expect(screen.getByLabelText(/comments/i)).toHaveAttribute('lang', 'fr')
    expect(screen.getByLabelText(/comments/i)).toHaveAttribute('spellcheck', 'true')

    fireEvent.change(screen.getByLabelText(/shift start/i), {
      target: { value: '06:00' },
    })
    fireEvent.change(screen.getByLabelText(/shift end/i), {
      target: { value: '14:00' },
    })
    fireEvent.change(screen.getByLabelText(/comments/i), {
      target: { value: 'Routine inspection completed.' },
    })
    fireEvent.click(screen.getByRole('button', { name: /save entry/i }))

    expect(screen.getByText(/operating hours: 06:00 to 14:00/i)).toBeInTheDocument()
    expect(screen.getByText(/routine inspection completed\./i)).toBeInTheDocument()
    expect(screen.getByText(/\d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}:\d{2}/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /edit journal entry/i }))
    const editStartInput = screen.getAllByLabelText(/shift start/i).at(-1)
    const editEndInput = screen.getAllByLabelText(/shift end/i).at(-1)
    const editCommentsInput = screen.getAllByLabelText(/comments/i).at(-1)
    fireEvent.change(editStartInput, { target: { value: '07:00' } })
    fireEvent.change(editEndInput, { target: { value: '15:00' } })
    fireEvent.change(editCommentsInput, { target: { value: 'Updated inspection.' } })
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }))

    expect(screen.getByText(/operating hours: 07:00 to 15:00/i)).toBeInTheDocument()
    expect(screen.getByText(/updated inspection\./i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /delete journal entry/i }))
    expect(screen.getByText(/no activity recorded yet/i)).toBeInTheDocument()
  })
})
