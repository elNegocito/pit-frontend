alter table public.drivers
  drop constraint drivers_pay_model_check,
  add constraint drivers_pay_model_check check (pay_model in ('flatbed','mixer','trucking','tandem'));

alter table public.pay_sheets
  drop constraint pay_sheets_pay_model_check,
  add constraint pay_sheets_pay_model_check check (pay_model in ('flatbed','mixer','trucking','tandem')),
  add constraint tandem_hourly_pay check (
    pay_model <> 'tandem' or (
      revenue_pct = 0 and per_yard_rate is null
      and ot_threshold = 40 and ot_rate is not null and ot_rate = round(hourly_rate * 1.5, 2)
    )
  );
